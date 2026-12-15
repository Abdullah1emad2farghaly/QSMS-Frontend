/**
 * Public API of the "parents" feature (School Manager: the Parents of the
 * active school). Routes are exposed separately through `./routes` (router only).
 */
export { AddressDetails } from './components/AddressDetails';
export { ParentPicker } from './components/ParentPicker';
export { parentKeys } from './constants/query-keys';
export {
  useParent,
  useParentByPhone,
  useSchoolParents,
  type ParentLookup,
} from './hooks/useParents';
export type { Parent, ParentAddress, ParentWithChildrenCount } from './types/parent.types';
export { phoneDigits, samePhone } from './utils/phone-match';
