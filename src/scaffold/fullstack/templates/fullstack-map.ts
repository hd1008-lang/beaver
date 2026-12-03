import { FullstackCore } from '@src/types';
import { FileMap, prefix } from '@src/scaffold/utils';
import { getDockerFileMap } from '@src/scaffold/shared/docker';
import { getFsdFileMap } from '@src/scaffold/react-vite/templates/fsd-layout';
import { getBprFileMap } from '@src/scaffold/react-vite/templates/bpr-layout';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { toReactViteCart, toBackendCart } from './carts';
import { getRootFileMap } from './root-files';
import { getFullstackKitFileMap } from './kit-setup';

// web/ = the unmodified FE map, server/ = the unmodified BE map, everything shared
// (Docker, data/, README, env example, Node workspaces root) at the top level.
// prefix() does not dedupe; path collisions are caught by test/fullstack-filemap.test.ts.
export const getFullstackFileMap = (cart: FullstackCore): FileMap => {
  const feCart = toReactViteCart(cart);
  const fe = cart.layout === 'FSD' ? getFsdFileMap(feCart) : getBprFileMap(feCart);
  const be = getBackendFileMap(toBackendCart(cart));

  return [
    ...getRootFileMap(cart),
    ...getDockerFileMap({ projectName: cart.projectName, language: cart.language, mode: 'fullstack' }),
    ...prefix('web', fe),
    ...prefix('server', be),
    // Both halves above are built with ai: 'NOT_USING', so this is the only kit.
    ...(cart.ai !== 'NOT_USING' ? getFullstackKitFileMap(cart) : []),
  ];
};
