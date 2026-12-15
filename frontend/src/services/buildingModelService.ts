import { useBuildingStore } from '../cad/store';
import type { CanonicalBuildingModel } from '../cad/types';
import { useVersionControlStore } from '../engines/version-control/vcStore';
import type { BimRevisionSnapshot } from '../engines/version-control/types';

export interface IBuildingModelService {
  getActiveModel(projectId: string): CanonicalBuildingModel;
  getRevisionSnapshots(projectId: string): BimRevisionSnapshot[];
}

export const localBuildingModelService: IBuildingModelService = {
  getActiveModel(projectId: string): CanonicalBuildingModel {
    const store = useBuildingStore.getState();
    return store.modelsByProject[projectId] || store.getActiveModel();
  },
  getRevisionSnapshots(projectId: string): BimRevisionSnapshot[] {
    return useVersionControlStore.getState().statesByProject[projectId]?.revisions || [];
  },
};
