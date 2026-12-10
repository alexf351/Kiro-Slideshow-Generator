// Studio backup: export / import of everything the Studio saves in a browser.
// Framework-free. See docs/growth-os-studio-migration.md.

export * from './format';
export * from './studioSchema';
export * from './storage';
export { exportStudioBackup, splitStateSecrets, mediaPath, backupFileName, type ExportOptions, type ExportResult } from './exportBackup';
export {
  openStudioBackup, compareWithTarget, planRestore, restoreStudioBackup, formatVersion,
  type LoadedBackup, type Comparison, type RestoreMode, type RestorePlan, type RestoreResult, type SummaryGroup, type Progress,
} from './importBackup';
export {
  convertLegacyBackup, openBackupForRestore, looksLikeLegacyBackup, legacyNote, dataUrlToBlobOrNull, LEGACY_APP_NAME,
  type LegacyInfo, type LegacyConversion, type OpenedBackup,
} from './legacyBackup';
export { buildZip, readZipIndex, zipEntryBlob, zipEntryBytes, type ZipPart, type ZipIndex } from './zipContainer';
export { encodeValue, decodeValue, canonicalJson, collectBlobPaths, collectBinaryPaths, TAG } from './valueCodec';
