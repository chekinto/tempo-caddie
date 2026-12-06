export const MAX_AUDIO_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_UPLOAD_BATCH_FILES = 25;
const MAX_SONG_TITLE_LENGTH = 160;
const SUPPORTED_AUDIO_EXTENSION_PATTERN = /\.(mp3|wav|m4a|aac|ogg|flac|opus|webm)$/i;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/g;

export interface AudioFileValidationResult {
  readonly isValid: boolean;
  readonly errorMessage?: string;
}

export function isSupportedAudioFile(file: Pick<File, 'name' | 'type'>): boolean {
  const normalizedName = file.name.toLowerCase();
  return file.type.startsWith('audio/') || SUPPORTED_AUDIO_EXTENSION_PATTERN.test(normalizedName);
}

export function validateAudioFile(
  file: Pick<File, 'name' | 'type' | 'size'>
): AudioFileValidationResult {
  if (!isSupportedAudioFile(file)) {
    return { isValid: false, errorMessage: 'Unsupported audio file type' };
  }
  if (file.size <= 0) {
    return { isValid: false, errorMessage: 'Audio file is empty' };
  }
  if (file.size > MAX_AUDIO_FILE_BYTES) {
    return { isValid: false, errorMessage: 'Audio file exceeds 100 MB limit' };
  }
  return { isValid: true };
}

export function parseSongTitle(fileName: string): string {
  const sanitized = fileName.replace(CONTROL_CHAR_PATTERN, '').trim();
  const withoutExtension = sanitized.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExtension
    .replace(/[_]+/g, ' ')
    .replace(/^\d{1,3}\s*[-.]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const resolved = cleaned || sanitized || 'Untitled Track';
  return resolved.slice(0, MAX_SONG_TITLE_LENGTH);
}
