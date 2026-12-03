import { BackendCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { ScaffoldError } from '@src/scaffold/errors';
import { getNodeFileMap } from './node-layout';
import { getGoFileMap } from './go-layout';
import { getBackendKitFileMap } from './kit-setup';

// Single entry point shared by the standalone Backend API project type and,
// from Phase 07, by Fullstack (which prefixes this map's output into server/).
// Dispatches on cart.language so the Go branch (Phase 05) can be parked without
// blocking anything that depends on the Node branch.
export const getBackendFileMap = (cart: BackendCore): FileMap => {
  switch (cart.language) {
    case 'NODE_EXPRESS':
      // Fullstack passes ai: 'NOT_USING' (its kit is composed at the root, Phase 07).
      return cart.ai !== 'NOT_USING'
        ? [...getNodeFileMap(cart), ...getBackendKitFileMap(cart)]
        : getNodeFileMap(cart);
    case 'GO_FIBER':
      return cart.ai !== 'NOT_USING'
        ? [...getGoFileMap(cart), ...getBackendKitFileMap(cart)]
        : getGoFileMap(cart);
    default: {
      const exhaustiveCheck: never = cart.language;
      throw new ScaffoldError(`Unknown backend language: ${exhaustiveCheck}`);
    }
  }
};
