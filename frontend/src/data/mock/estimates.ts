import type { Estimate } from '../../types/estimate';

export const mockEstimates: Estimate[] = [
  {
    id: 'estimate-1',
    projectId: 'project-1',
    contingencyRate: 10,
    updatedAt: '2026-10-23T00:00:00.000Z',
    items: [
      {
        id: 'estimate-item-1',
        estimateId: 'estimate-1',
        materialId: 'material-1',
        name: 'ss',
        quantity: 14,
        unit: 'pcs',
        unitCost: 5,
      },
    ],
  },
];
