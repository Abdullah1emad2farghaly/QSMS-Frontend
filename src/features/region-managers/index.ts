/**
 * Public API of the "region-managers" feature (Organization Manager: who
 * oversees which area). Routes are exposed separately through `./routes`.
 */
export type { RegionManagerAssignment } from './types/region-manager.types';

/** The area cascade (any level of the organization's country), shared with the reports' area filter. */
export { AreaPicker } from './components/AreaPicker';
