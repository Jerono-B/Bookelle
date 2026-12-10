// Looks up book details by ISBN from Google Books, then Open Library as a backup.
// Both are free and need no account for light use.

export type IsbnInfo = {
  title: string;
  author: string;
  description: string;
  genres: string;
  language: string;
  publication_date: string; // YYYY-MM-DD, or "" when the source gives only a year or month
  cover: string;
  source: string;
};

function stripHtml(text: string) {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function languageName(code?: string) {
  if (!code) return "";
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function toIsoDate(value?: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^[A-Za-z]+ \d{1,2}, \d{4}$/.test(value)) {
    const d = new Date(value);
    if (!isNaN(d.getTime())) {
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${d.getFullYear()}-${m}-${day}`;
    }
  }
  return ""; // only a year or month is known, so leave the date blank rather than guess
}

function unique(list: string[]) {
  return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

type GoogleVolume = {
  title?: string;
  subtitle?: string;
  authors?: string[];
  description?: string;
  categories?: string[];
  language?: string;
  publishedDate?: string;
  imageLinks?: { thumbnail?: string; smallThumbnail?: string };
};

async function fromGoogle(isbn: string): Promise<IsbnInfo | null> {
  const res = await fetch(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`,
  );
  if (!res.ok) return null;
  const data = await res.json();
  const v: GoogleVolume | undefined = data.items?.[0]?.volumeInfo;
  if (!v?.title) return null;
  const genres = unique((v.categories ?? []).flatMap((c) => c.split("/")));
  return {
    title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title,
    author: (v.authors ?? []).join(", ").slice(0, 150),
    description: v.description ? stripHtml(v.description) : "",
    genres: genres.join(", ").slice(0, 200),
    language: languageName(v.language),
    publication_date: toIsoDate(v.publishedDate),
    cover: (
      v.imageLinks?.thumbnail ??
      v.imageLinks?.smallThumbnail ??
      ""
    ).replace("http://", "https://"),
    source: "Google Books",
  };
}

type OpenLibraryBook = {
  title?: string;
  subtitle?: string;
  authors?: { name: string }[];
  subjects?: { name: string }[];
  publish_date?: string;
  cover?: { large?: string; medium?: string };
};

async function fromOpenLibrary(isbn: string): Promise<IsbnInfo | null> {
  const res = await fetch(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
  );
  if (!res.ok) return null;
  const data = await res.json();
  const b: OpenLibraryBook | undefined = data[`ISBN:${isbn}`];
  if (!b?.title) return null;
  return {
    title: b.subtitle ? `${b.title}: ${b.subtitle}` : b.title,
    author: (b.authors ?? [])
      .map((a) => a.name)
      .join(", ")
      .slice(0, 150),
    description: "",
    genres: unique((b.subjects ?? []).map((s) => s.name))
      .slice(0, 5)
      .join(", ")
      .slice(0, 200),
    language: "",
    publication_date: toIsoDate(b.publish_date),
    cover: b.cover?.large ?? b.cover?.medium ?? "",
    source: "Open Library",
  };
}

export async function lookupIsbn(isbn: string): Promise<IsbnInfo | null> {
  try {
    const google = await fromGoogle(isbn);
    if (google) return google;
  } catch {
    // fall through to the backup source
  }
  try {
    return await fromOpenLibrary(isbn);
  } catch {
    return null;
  }
}
