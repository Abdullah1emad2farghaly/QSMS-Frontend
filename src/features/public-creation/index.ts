/**
 * Public API of the "public-creation" feature (organization registration,
 * school submission). Routes are exposed separately through `./routes`
 * (router only). The address and GPS fields are shared with the schools
 * feature, which creates schools and changes their address with the same rules.
 */
export { GpsAcquisitionStatus } from './components/GpsAcquisitionStatus';
export { GpsField } from './components/GpsField';
export { LocationFields } from './components/LocationFields';
export { PUBLIC_CREATION_ROUTES } from './constants/routes';
export {
  GPS_ACQUISITION_TIMEOUT_MS,
  useGeolocation,
  type GeolocationError,
  type GeolocationState,
} from './hooks/useGeolocation';
export {
  EMPTY_LOCATION,
  gpsSchema,
  locationSchema,
  type LocationValue,
  type SelectedUnit,
} from './schemas/registration.schema';
export { MAX_GPS_ACCURACY_METERS, type Gps } from './types/public-creation.types';
export { ADDRESS_ERROR_CODES, codesTo } from './utils/form-errors';
