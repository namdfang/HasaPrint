/**
 * Mask email: seller1@gmail.com → s*****1@gmail.com
 * - Giữ ký tự đầu + cuối của tên trước @
 * - Mask phần giữa bằng dấu *
 * - Giữ nguyên domain
 */
export function maskEmail(email: string | undefined | null): string | undefined {
  if (!email) return undefined;

  const atIndex = email.indexOf('@');

  if (atIndex === -1) return email;

  const name = email.slice(0, atIndex);
  const domain = email.slice(atIndex);

  if (name.length <= 2) {
    return '*' + domain;
  }

  return name[0] + '*'.repeat(Math.max(3, name.length - 2)) + name[name.length - 1] + domain;
}

/**
 * Mask full name: "John Doe" → "J*** D**"
 */
export function maskName(name: string | undefined | null): string | undefined {
  if (!name) return undefined;

  return name
    .split(' ')
    .map((part) => (part.length <= 1 ? part : part[0] + '*'.repeat(Math.max(2, part.length - 1))))
    .join(' ');
}
