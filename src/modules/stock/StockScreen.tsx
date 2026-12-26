import { useState } from 'react';
import { Page, CircleButton } from '../../ui/Page';

import { StockPanel } from './StockPanel';
import { features } from '../catalog/features';

export function StockScreen({
  id,
  back,
}: {
  id: 'inventory' | 'intake' | 'usage' | 'portions';
  back?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <Page
      title={id === 'portions' ? features.portions.title : features.inventory.title}
      back={back}
      right={<CircleButton label="Thêm dữ liệu" icon="add" onPress={() => setAdding(true)} />}
    >
      <StockPanel
        key={id}
        initialDirection={id === 'usage' ? 'out' : 'in'}
        byPortion={id === 'portions'}
        adding={adding}
        closeAdding={() => setAdding(false)}
      />
    </Page>
  );
}
