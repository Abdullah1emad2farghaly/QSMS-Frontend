/**
 * Public API of the "school-reports" feature: the School Manager's reports of
 * the ACTIVE school (Swagger Reports module, Report Modules 37/38). Routes are
 * exposed separately through `./routes`. Other features link to a report with
 * `SCHOOL_AREA_ROUTES.reportOn` (schools), so nothing depends on this feature.
 */
export { SCHOOL_REPORTS_ROUTES } from './constants/routes';
export { schoolReportKeys } from './constants/query-keys';
