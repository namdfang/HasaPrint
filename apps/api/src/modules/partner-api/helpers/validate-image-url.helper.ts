/**
 * Lightweight URL transformer cho image artwork URLs.
 * Chỉ convert URL format (no network call) để tận dụng tối đa logic
 * `uploadService.downloadAndUploadImage()` đã có (sharp validate cuối cùng).
 *
 * Việc validate URL THẬT SỰ accessible + parse-able as image
 * vẫn do `downloadAndUploadImage()` quyết định (như flow import web hiện tại).
 */

const GDRIVE_VIEW_PATTERN = /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)\/view/;
const GDRIVE_OPEN_PATTERN = /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/;

/**
 * Convert Google Drive sharing URL → direct download URL.
 * Trả về URL không đổi nếu không phải GDrive.
 */
export function resolveImageUrl(url: string): string {
  const viewMatch = url.match(GDRIVE_VIEW_PATTERN);

  if (viewMatch) {
    return `https://drive.google.com/uc?export=download&id=${viewMatch[1]}`;
  }

  const openMatch = url.match(GDRIVE_OPEN_PATTERN);

  if (openMatch) {
    return `https://drive.google.com/uc?export=download&id=${openMatch[1]}`;
  }

  return url;
}
