import { BackendCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { ScaffoldError } from '@src/scaffold/errors';
import { getNodeFileMap } from './node-layout';

// Single entry point shared by the standalone Backend API project type and,
// from Phase 07, by Fullstack (which prefixes this map's output into server/).
// Dispatches on cart.language so the Go branch (Phase 05) can be parked without
// blocking anything that depends on the Node branch.
export const getBackendFileMap = (cart: BackendCore): FileMap => {
  switch (cart.language) {
    case 'NODE_EXPRESS':
      return getNodeFileMap(cart);
    case 'GO_FIBER':
      throw new ScaffoldError('Go + Fiber backend scaffolding is not implemented yet (Phase 05).');
    default: {
      const exhaustiveCheck: never = cart.language;
      throw new ScaffoldError(`Unknown backend language: ${exhaustiveCheck}`);
    }
  }
};
