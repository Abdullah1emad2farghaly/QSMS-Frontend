import arAcademics from './ar/academics.json';
import arAuth from './ar/auth.json';
import arBilling from './ar/billing.json';
import arExams from './ar/exams.json';
import arExcelImport from './ar/excelImport.json';
import arCommon from './ar/common.json';
import arGroups from './ar/groups.json';
import arLanding from './ar/landing.json';
import arActivity from './ar/activity.json';
import arManagers from './ar/managers.json';
import arNotifications from './ar/notifications.json';
import arOrganization from './ar/organization.json';
import arParents from './ar/parents.json';
import arParentPortal from './ar/parentPortal.json';
import arQuran from './ar/quran.json';
import arRegistration from './ar/registration.json';
import arReports from './ar/reports.json';
import arSchoolActivity from './ar/schoolActivity.json';
import arSchoolReports from './ar/schoolReports.json';
import arSchools from './ar/schools.json';
import arShell from './ar/shell.json';
import arStudents from './ar/students.json';
import arTeacherWorkspace from './ar/teacherWorkspace.json';
import arTeachers from './ar/teachers.json';
import enAcademics from './en/academics.json';
import enAuth from './en/auth.json';
import enBilling from './en/billing.json';
import enExams from './en/exams.json';
import enExcelImport from './en/excelImport.json';
import enCommon from './en/common.json';
import enGroups from './en/groups.json';
import enLanding from './en/landing.json';
import enActivity from './en/activity.json';
import enManagers from './en/managers.json';
import enNotifications from './en/notifications.json';
import enOrganization from './en/organization.json';
import enParents from './en/parents.json';
import enParentPortal from './en/parentPortal.json';
import enQuran from './en/quran.json';
import enRegistration from './en/registration.json';
import enReports from './en/reports.json';
import enSchoolActivity from './en/schoolActivity.json';
import enSchoolReports from './en/schoolReports.json';
import enSchools from './en/schools.json';
import enShell from './en/shell.json';
import enStudents from './en/students.json';
import enTeacherWorkspace from './en/teacherWorkspace.json';
import enTeachers from './en/teachers.json';

/**
 * Translation resources, one JSON file per namespace per language:
 *   src/locales/<language>/<namespace>.json
 *
 * English is the source of truth for keys: `satisfies` makes the build fail
 * if Arabic is missing a key that English defines. Arabic may add plural forms
 * (`_zero`, `_two`, `_few`, `_many`) that English does not need.
 */
export const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    registration: enRegistration,
    shell: enShell,
    organization: enOrganization,
    schools: enSchools,
    managers: enManagers,
    reports: enReports,
    activity: enActivity,
    students: enStudents,
    parents: enParents,
    teachers: enTeachers,
    groups: enGroups,
    quran: enQuran,
    academics: enAcademics,
    exams: enExams,
    billing: enBilling,
    schoolReports: enSchoolReports,
    excelImport: enExcelImport,
    schoolActivity: enSchoolActivity,
    teacherWorkspace: enTeacherWorkspace,
    parentPortal: enParentPortal,
    notifications: enNotifications,
    landing: enLanding,
  },
  ar: {
    common: arCommon satisfies typeof enCommon,
    auth: arAuth satisfies typeof enAuth,
    registration: arRegistration satisfies typeof enRegistration,
    shell: arShell satisfies typeof enShell,
    organization: arOrganization satisfies typeof enOrganization,
    schools: arSchools satisfies typeof enSchools,
    managers: arManagers satisfies typeof enManagers,
    reports: arReports satisfies typeof enReports,
    activity: arActivity satisfies typeof enActivity,
    students: arStudents satisfies typeof enStudents,
    parents: arParents satisfies typeof enParents,
    teachers: arTeachers satisfies typeof enTeachers,
    groups: arGroups satisfies typeof enGroups,
    quran: arQuran satisfies typeof enQuran,
    academics: arAcademics satisfies typeof enAcademics,
    exams: arExams satisfies typeof enExams,
    billing: arBilling satisfies typeof enBilling,
    schoolReports: arSchoolReports satisfies typeof enSchoolReports,
    excelImport: arExcelImport satisfies typeof enExcelImport,
    schoolActivity: arSchoolActivity satisfies typeof enSchoolActivity,
    teacherWorkspace: arTeacherWorkspace satisfies typeof enTeacherWorkspace,
    parentPortal: arParentPortal satisfies typeof enParentPortal,
    notifications: arNotifications satisfies typeof enNotifications,
    landing: arLanding satisfies typeof enLanding,
  },
} as const;

export type TranslationResources = (typeof resources)['en'];
export type TranslationNamespace = keyof TranslationResources;
export const NAMESPACES = Object.keys(resources.en) as TranslationNamespace[];
