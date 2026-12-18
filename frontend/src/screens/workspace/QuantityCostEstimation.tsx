import React from 'react';
import { AppShell } from '../../components/AppShell';
import { QuantityCostCenter } from '../../workspaces/quantity-cost/QuantityCostCenter';

export const QuantityCostEstimation: React.FC = () => {
  return (
    <AppShell>
      <QuantityCostCenter />
    </AppShell>
  );
};
