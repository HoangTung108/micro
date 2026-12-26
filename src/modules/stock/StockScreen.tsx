import { Page } from '../../ui/Page';

import { StockPanel } from './StockPanel';
import { features } from '../catalog/features';

export function StockScreen({
  id,
  back,
}: {
  id: 'inventory' | 'intake' | 'usage' | 'portions';
  back?: () => void;
}) {
  return (
    <Page title={id === 'portions' ? features.portions.title : features.inventory.title} back={back}>
      <StockPanel
        key={id}
        initialDirection={id === 'usage' ? 'out' : 'in'}
        byPortion={id === 'portions'}
      />
    </Page>
  );
}
