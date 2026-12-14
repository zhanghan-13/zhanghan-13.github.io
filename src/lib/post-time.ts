/** Only accept calendar dates or timestamps already expressed in Beijing time. */
export function formatArticleTime(value: string): string {
  return value.slice(0, 16).replaceAll('-', '.').replace('T', ' ')
}

export interface PostTime {
  date: string
  publishedAt?: string
  updatedAt?: string
}

export function validTimeOrder({ date, publishedAt, updatedAt }: PostTime): boolean {
  // All timestamps use a fixed offset, so lexical order equals chronological order.
  if (publishedAt && publishedAt.slice(0, 10) !== date) return false
  return !updatedAt || updatedAt > (publishedAt ?? date)
}
