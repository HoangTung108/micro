import { Pressable, Text } from 'react-native';
import { Page } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { StockPanel } from './StockPanel';
import { features } from '../catalog/features';

export function StockScreen({
  id,
  back,
}: {
  id: 'inventory' | 'intake' | 'usage' | 'portions';
  back?: () => void;
}) {
  const { ui } = useTheme();
  return (
    <Page
      title={id === 'portions' ? features.portions.title : features.inventory.title}
      top={
        back && (
          <Pressable onPress={back} accessibilityRole="button" hitSlop={10}>
            <Text style={ui.link}>‹ Quay lại</Text>
          </Pressable>
        )
      }
    >
      <StockPanel
        key={id}
        initialDirection={id === 'usage' ? 'out' : 'in'}
        byPortion={id === 'portions'}
      />
    </Page>
  );
}
