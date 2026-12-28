import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  appendFileSync,
} from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { appleDevices, androidDevices, targets } from './devices.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const modules = join(root, 'node_modules');
const output = join(root, '.expo', 'device-artifacts');
const iosId = process.env.IOS_BUNDLE_ID || 'com.hoangtung08.microkitchen';
const androidId = process.env.ANDROID_PACKAGE || 'com.hoangtung08.microkitchen';
const sdk =
  process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), 'Library/Android/sdk');
const adb = existsSync(join(sdk, 'platform-tools/adb')) ? join(sdk, 'platform-tools/adb') : 'adb';
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
function run(cmd, args, cwd = root, capture = false) {
  const result = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: capture ? 'pipe' : 'inherit',
    env: {
      ...process.env,
      CI: '1',
      NODE_ENV: 'production',
      ...(existsSync(sdk) ? { ANDROID_HOME: sdk } : {}),
    },
  });
  if (result.error) throw Error(cmd + ': ' + result.error.message);
  if (result.status !== 0)
    throw Error(cmd + ' thất bại. ' + (result.stderr || result.stdout || 'Xem log phía trên.').trim());
  return result.stdout;
}
function discover(platform, tmp) {
  if (platform === 'android') return androidDevices(run(adb, ['devices', '-l'], root, true));
  const path = join(tmp, 'devices.json');
  run('xcrun', ['devicectl', 'list', 'devices', '--json-output', path], root, true);
  return appleDevices(json(path));
}
function team() {
  if (process.env.APPLE_TEAM_ID) return process.env.APPLE_TEAM_ID;
  const settings = run(
    'defaults',
    ['read', 'com.apple.dt.Xcode', 'IDEProvisioningTeamByIdentifier'],
    root,
    true,
  );
  const ids = [...new Set(Array.from(settings.matchAll(/teamID\s*=\s*"?([A-Z0-9]{10})/g), (m) => m[1]))];
  if (ids.length !== 1) throw Error('Đăng nhập Xcode và đặt APPLE_TEAM_ID cho team cần ký.');
  return ids[0];
}
function stage(platform, dir) {
  mkdirSync(dir);
  for (const part of [
    'App.tsx',
    'index.ts',
    'src',
    'tsconfig.json',
    'assets',
    'server/src/model.ts',
    'server/src/telemetry.ts',
    'google-services.json',
    'babel.config.js',
    '.env',
    '.env.local',
    '.env.production',
    '.env.production.local',
  ]) {
    const source = join(root, part);
    if (existsSync(source)) cpSync(source, join(dir, part), { recursive: true });
  }
  symlinkSync(modules, join(dir, 'node_modules'), 'dir');
  const config = json(join(root, 'app.json'));
  const pkg = json(join(root, 'package.json'));
  const declared = pkg.dependencies.expo;
  for (const name of Object.keys(pkg.dependencies)) {
    const manifest = join(modules, name, 'package.json');
    if (!existsSync(manifest))
      throw Error('Thiếu thư viện ' + name + '. Cài các dependency trước khi build.');
    pkg.dependencies[name] = json(manifest).version;
  }
  if (declared.match(/\d+/)?.[0] !== pkg.dependencies.expo.split('.')[0])
    console.warn('Chú ý: package.json khai báo Expo ' + declared + ', phiên bản cài đặt khác.');
  console.log(
    'Build với Expo ' +
      pkg.dependencies.expo +
      ', React Native ' +
      pkg.dependencies['react-native'] +
      ' trong node_modules.',
  );
  if (platform === 'ios')
    config.expo.ios = { ...config.expo.ios, bundleIdentifier: iosId, appleTeamId: team() };
  else {
    config.expo.android = { ...config.expo.android, package: androidId };
    // Firebase Cloud Messaging delivers alerts while the app is closed.
    if (existsSync(join(root, 'google-services.json')))
      config.expo.android.googleServicesFile = './google-services.json';
    else console.warn('Thiếu google-services.json: Android chỉ nhận cảnh báo khi ứng dụng đang chạy.');
  }
  writeFileSync(join(dir, 'app.json'), JSON.stringify(config, null, 2));
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
  writeFileSync(
    join(dir, 'metro.config.js'),
    `const config=require('expo/metro-config').getDefaultConfig(__dirname);
config.watchFolders=[...config.watchFolders,require('fs').realpathSync(__dirname+'/node_modules')];
module.exports=config;\n`,
  );
  run(
    process.execPath,
    [join(modules, 'expo/bin/cli'), 'prebuild', '--platform', platform, '--no-install'],
    dir,
  );
}
function prepareIOS(dir, push) {
  const ios = join(dir, 'ios');
  const workspace = readdirSync(ios).find((x) => x.endsWith('.xcodeproj'));
  if (!workspace) throw Error('Thiếu dự án Xcode.');
  const scheme = workspace.slice(0, -'.xcodeproj'.length);
  if (!push) {
    console.log('Bản thử iOS không có push từ xa. Dùng --push nếu team hỗ trợ.');
    const plist = join(ios, scheme, scheme + '.entitlements');
    if (existsSync(plist) && readFileSync(plist, 'utf8').includes('aps-environment'))
      run('plutil', ['-remove', 'aps-environment', plist]);
  }
  run('pod', ['install'], ios);
  appendFileSync(join(ios, '.xcode.env.local'), '\nexport ENTRY_FILE="' + join(dir, 'index.ts') + '"\n');
  return scheme;
}
function buildIOS(dir, scheme, device) {
  console.log('Xcode đang build và ký cho ' + (device?.name || 'iOS') + '…');
  const derived = join(dir, 'out');
  run(
    'xcodebuild',
    [
      '-quiet',
      '-workspace',
      join(dir, 'ios', scheme + '.xcworkspace'),
      '-scheme',
      scheme,
      '-configuration',
      'Release',
      '-destination',
      device ? 'platform=iOS,id=' + device.id : 'generic/platform=iOS',
      '-derivedDataPath',
      derived,
      '-allowProvisioningUpdates',
      ...(device ? ['-allowProvisioningDeviceRegistration'] : []),
      'ARCHS=arm64',
      'ONLY_ACTIVE_ARCH=YES',
      'DEBUG_INFORMATION_FORMAT=dwarf',
      'COMPILER_INDEX_STORE_ENABLE=NO',
      'build',
    ],
    dir,
  );
  const app = join(derived, 'Build/Products/Release-iphoneos', scheme + '.app');
  run('codesign', ['--verify', '--deep', '--strict', app]);
  const dest = join(output, (device?.id || 'ios') + '-' + Date.now() + '.app');
  run('ditto', [app, dest]);
  console.log('Đã ký:', dest);
  if (!device) return;
  run('xcrun', ['devicectl', 'device', 'install', 'app', '--device', device.id, dest]);
  console.log('Đã cài trên ' + device.name);
  try {
    run('xcrun', ['devicectl', 'device', 'process', 'launch', '--device', device.id, iosId]);
  } catch (e) {
    throw Error(
      e.message +
        ' Đã cài, chưa mở được. Kiểm tra khóa màn hình và độ tin cậy của hồ sơ ký trên iPhone.',
    );
  }
}
function buildAndroid(dir, group) {
  const abis = [
    ...new Set(
      group.map((device) =>
        run(adb, ['-s', device.id, 'shell', 'getprop', 'ro.product.cpu.abi'], dir, true).trim(),
      ),
    ),
  ];
  const supported = ['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64'];
  const architectures =
    abis.length && abis.every((abi) => supported.includes(abi))
      ? ['-PreactNativeArchitectures=' + abis.join(',')]
      : [];

  const folder = join(dir, 'android');
  run(
    'bash',
    ['gradlew', ':app:assembleRelease', '--no-daemon', '--max-workers=3', ...architectures],
    folder,
  );
  const dest = join(output, 'MicroKitchen.apk');
  cpSync(join(folder, 'app/build/outputs/apk/release/app-release.apk'), dest);
  console.log('APK thử nghiệm:', dest);
  return dest;
}
function installAndroid(device, apk) {
  run(adb, ['-s', device.id, 'install', '-r', apk]);
  const response = run(
    adb,
    ['-s', device.id, 'shell', 'am', 'start', '-W', '-n', androidId + '/.MainActivity'],
    root,
    true,
  );
  console.log(response);
  if (!response.includes('Status: ok')) throw Error('Không xác nhận được ứng dụng Android đã mở.');
}

async function main(tmp) {
  const { values: flags, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      list: { type: 'boolean' },
      check: { type: 'boolean' },
      help: { type: 'boolean' },
      device: { type: 'string' },
      all: { type: 'boolean' },
      push: { type: 'boolean' },
      'build-only': { type: 'boolean' },
    },
  });
  if (flags.help) {
    console.log(
      'npm run device -- [ios|android] [--list | --check | --device ID | --all | --build-only] [--push]',
    );
    return;
  }
  const [platform] = positionals;
  if (positionals.length > 1 || (platform && !['ios', 'android'].includes(platform)))
    throw Error('Nền tảng phải là ios hoặc android.');
  if ([flags.check, flags.list, flags.device, flags.all, flags['build-only']].filter(Boolean).length > 1)
    throw Error('Chỉ chọn một chế độ.');
  if (flags.device !== undefined && !flags.device.trim()) throw Error('Thiếu tên hoặc ID thiết bị.');
  if (platform === 'ios' && process.platform !== 'darwin') throw Error('Cài iOS cần macOS và Xcode.');
  const platforms = platform
    ? [platform]
    : process.platform === 'darwin'
      ? ['ios', 'android']
      : ['android'];
  let selected = [];
  if (flags['build-only'] || flags.check) {
    if (!platform) throw Error('Chọn ios hoặc android.');
  } else {
    const devices = [];
    for (const os of platforms) {
      try {
        devices.push(...discover(os, tmp));
      } catch (e) {
        if (platform) throw e;
        console.warn(e.message);
      }
    }
    if (devices.length) console.table(devices);
    else console.log('Không phát hiện thiết bị.');
    if (flags.list) return;
    if (
      process.stdin.isTTY &&
      !flags.device &&
      !flags.all &&
      devices.filter((d) => d.ready).length > 1
    ) {
      const prompt = createInterface({ input: process.stdin, output: process.stdout });
      try {
        const answer = (
          await prompt.question('Chọn số thứ tự thiết bị hoặc gõ all để cài tất cả: ')
        ).trim();
        if (answer === 'all') flags.all = true;
        else if (/^\d+$/.test(answer) && devices[Number(answer)]?.ready)
          flags.device = devices[Number(answer)].id;
        else throw Error('Thiết bị không hợp lệ hoặc chưa sẵn sàng.');
      } finally {
        prompt.close();
      }
    }
    selected = targets(devices, flags);
  }
  mkdirSync(output, { recursive: true });
  const failures = [];
  for (const os of platforms) {
    const group = selected.filter((d) => d.platform === os);
    if (!group.length && !flags['build-only'] && !flags.check) continue;
    const dir = join(tmp, os);
    try {
      console.log('Đang chuẩn bị dự án ' + os + '…');
      stage(os, dir);
      if (flags.check) {
        run(
          process.execPath,
          [join(modules, 'expo/bin/cli'), 'export', '--platform', os, '--output-dir', 'bundle-check'],
          dir,
        );
        console.log('Đã kiểm tra cấu hình native và bundle ' + os + '.');
        continue;
      }
      const scheme = os === 'ios' ? prepareIOS(dir, flags.push) : null;
      const apk = os === 'android' ? buildAndroid(dir, group) : null;
      for (const device of group.length ? group : [null]) {
        try {
          if (os === 'ios') buildIOS(dir, scheme, device);
          else if (device) installAndroid(device, apk);
          if (device) console.log('Đã mở ứng dụng trên ' + device.name);
        } catch (e) {
          failures.push((device?.name || os) + ': ' + e.message);
        }
      }
    } catch (e) {
      failures.push(os + ': ' + e.message);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  if (failures.length) throw Error(failures.join('\n'));
}
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'micro-usb-')));
try {
  await main(temp);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
