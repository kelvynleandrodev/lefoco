import type { BookCategory, IdentifiedBookCandidate } from "@/types/book";

const OFFLINE_FALLBACK_CATALOG: Array<{
  title: string;
  subtitle?: string;
  author: string;
  isbn: string;
  publisher: string;
  totalPages: number;
  category: BookCategory;
  synopsis: string;
  keywords: string[];
}> = [
  {
    title: "Hábitos Atômicos",
    subtitle: "Um método fácil e comprovado de criar bons hábitos e se livrar dos maus",
    author: "James Clear",
    isbn: "9788550807560",
    publisher: "Alta Books",
    totalPages: 320,
    category: "Produtividade",
    synopsis:
      "Pequenas mudanças diárias de 1% geram resultados extraordinários ao longo do tempo através de sistemas claros e práticos.",
    keywords: ["habitos", "atomicos", "atomic", "habits", "james", "clear"],
  },
  {
    title: "O Poder do Hábito",
    subtitle: "Por que fazemos o que fazemos na vida e nos negócios",
    author: "Charles Duhigg",
    isbn: "9788539004119",
    publisher: "Objetiva",
    totalPages: 408,
    category: "Psicologia",
    synopsis:
      "Investigação fascinante sobre a neurociência da deixa, rotina e recompensa e como transformar padrões diários.",
    keywords: ["poder", "habito", "charles", "duhigg", "power", "habit"],
  },
  {
    title: "Essencialismo",
    subtitle: "A disciplinada busca por menos",
    author: "Greg McKeown",
    isbn: "9788543102146",
    publisher: "Sextante",
    totalPages: 272,
    category: "Produtividade",
    synopsis:
      "Aprenda a dizer não ao que não importa para investir sua energia apenas no que realmente traz impacto.",
    keywords: ["essencialismo", "essentialism", "greg", "mckeown", "menos"],
  },
  {
    title: "Código Limpo",
    subtitle: "Habilidades práticas do Agile Software",
    author: "Robert C. Martin",
    isbn: "9788576082675",
    publisher: "Alta Books",
    totalPages: 425,
    category: "Tecnologia",
    synopsis:
      "Guia clássico para escrever código legível, testável e sustentável com exemplos reais e heurísticas de engenharia.",
    keywords: ["codigo", "limpo", "clean", "code", "martin", "uncle", "bob"],
  },
  {
    title: "Entendendo Algoritmos",
    subtitle: "Um guia ilustrado para programadores e outros curiosos",
    author: "Aditya Y. Bhargava",
    isbn: "9788575225639",
    publisher: "Novatec",
    totalPages: 264,
    category: "Tecnologia",
    synopsis:
      "Explica busca binária, grafos, recursão e programação dinâmica de forma leve, visual e prática.",
    keywords: ["entendendo", "algoritmos", "grokking", "algorithms", "bhargava"],
  },
  {
    title: "1984",
    author: "George Orwell",
    isbn: "9788535914849",
    publisher: "Companhia das Letras",
    totalPages: 416,
    category: "Ficção",
    synopsis:
      "Um clássico distópico sobre vigilância total, linguagem e resistência humana sob o olhar do Grande Irmão.",
    keywords: ["1984", "george", "orwell", "winston", "grande", "irmao"],
  },
  {
    title: "Duna",
    author: "Frank Herbert",
    isbn: "9788576573135",
    publisher: "Aleph",
    totalPages: 680,
    category: "Fantasia",
    synopsis:
      "Épico de ficção científica ambientado no planeta desértico Arrakis envolvendo política, ecologia e destino.",
    keywords: ["duna", "dune", "frank", "herbert", "arrakis"],
  },
  {
    title: "Dom Casmurro",
    author: "Machado de Assis",
    isbn: "9788520934968",
    publisher: "Nova Fronteira",
    totalPages: 256,
    category: "Ficção",
    synopsis:
      "Obra-prima da literatura brasileira narrada por Bentinho sobre memória, ciúme e os enigmas de Capitu.",
    keywords: ["dom", "casmurro", "machado", "assis", "capitu", "bentinho"],
  },
  {
    title: "O Pequeno Príncipe",
    author: "Antoine de Saint-Exupéry",
    isbn: "9788595081512",
    publisher: "HarperCollins",
    totalPages: 96,
    category: "Ficção",
    synopsis:
      "Fábula poética sobre amizade, cuidado e o que é essencial aos olhos do coração.",
    keywords: ["pequeno", "principe", "little", "prince", "exupery"],
  },
  {
    title: "Sapiens",
    subtitle: "Uma breve história da humanidade",
    author: "Yuval Noah Harari",
    isbn: "9788525432186",
    publisher: "L&PM",
    totalPages: 464,
    category: "Ciências",
    synopsis:
      "Panorama envolvente da evolução humana da Revolução Cognitiva até os dilemas da era tecnológica.",
    keywords: ["sapiens", "harari", "yuval", "humanidade"],
  },
  {
    title: "Mindset",
    subtitle: "A nova psicologia do sucesso",
    author: "Carol S. Dweck",
    isbn: "9788547000240",
    publisher: "Objetiva",
    totalPages: 312,
    category: "Psicologia",
    synopsis:
      "Como a mentalidade de crescimento transforma desafios em aprendizado nos estudos, trabalho e relações.",
    keywords: ["mindset", "carol", "dweck", "sucesso", "crescimento"],
  },
  {
    title: "A Psicologia Financeira",
    subtitle: "Lições atemporais sobre fortuna, ganância e felicidade",
    author: "Morgan Housel",
    isbn: "9786555111101",
    publisher: "HarperCollins",
    totalPages: 304,
    category: "Negócios",
    synopsis:
      "Histórias curtas mostrando que lidar bem com dinheiro tem muito mais a ver com comportamento do que planilhas.",
    keywords: ["psicologia", "financeira", "morgan", "housel", "psychology", "money"],
  },
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractIsbnFromText(text: string): string | undefined {
  const compact = text.replace(/[-\s]/g, "");
  const isbn13 = compact.match(/97[89]\d{10}/);
  if (isbn13) return isbn13[0];
  const isbn10 = compact.match(/\b\d{9}[\dXx]\b/);
  if (isbn10) return isbn10[0].toUpperCase();
  return undefined;
}

export function mapCategoryToPortuguese(raw?: string | string[]): BookCategory {
  const joined = Array.isArray(raw) ? raw.join(" ").toLowerCase() : (raw ?? "").toLowerCase();
  if (!joined) return "Outro";
  if (joined.includes("fantasy") || joined.includes("fantasia") || joined.includes("sci-fi") || joined.includes("science fiction")) {
    return "Fantasia";
  }
  if (joined.includes("fiction") || joined.includes("ficc") || joined.includes("romance") || joined.includes("literat")) {
    return "Ficção";
  }
  if (joined.includes("self-help") || joined.includes("productiv") || joined.includes("time management") || joined.includes("autoajuda")) {
    return "Produtividade";
  }
  if (joined.includes("computer") || joined.includes("program") || joined.includes("software") || joined.includes("tech")) {
    return "Tecnologia";
  }
  if (joined.includes("psych") || joined.includes("psico") || joined.includes("neuro") || joined.includes("mind")) {
    return "Psicologia";
  }
  if (joined.includes("biograph") || joined.includes("memoir")) {
    return "Biografia";
  }
  if (joined.includes("business") || joined.includes("econ") || joined.includes("finance") || joined.includes("negoc")) {
    return "Negócios";
  }
  if (joined.includes("philos") || joined.includes("filos")) {
    return "Filosofia";
  }
  if (joined.includes("scien") || joined.includes("history") || joined.includes("hist")) {
    return "Ciências";
  }
  return "Outro";
}

export function generateAiReadingTip(title: string, category: BookCategory, totalPages: number): string {
  const shortChunk = totalPages <= 180 ? 8 : totalPages <= 350 ? 10 : 12;
  switch (category) {
    case "Tecnologia":
      return `Dica do Tico: Leia ${shortChunk} páginas de "${title}" com um bloquinho ao lado para anotar 1 ideia aplicável hoje.`;
    case "Produtividade":
    case "Negócios":
      return `Dica do Tico: Comece com só 5 min e escolha 1 hábito ou conceito do capítulo para testar na prática.`;
    case "Ficção":
    case "Fantasia":
      return `Dica do Tico: Mergulhe em 1 cena hoje (${shortChunk} págs) sem pressa — o ritmo da história faz o resto.`;
    case "Psicologia":
    case "Filosofia":
      return `Dica do Tico: Leia ${shortChunk} páginas em um momento calmo e salve 1 frase marcante nas suas anotações.`;
    default:
      return `Dica do Tico: Quebre em um primeiro passo leve de ${shortChunk} páginas ou apenas 5 minutinhos hoje.`;
  }
}

export function cleanQueryString(raw: string): string {
  const stopWords = new Set([
    "edicao",
    "nova",
    "revista",
    "ampliada",
    "bestseller",
    "best",
    "seller",
    "nacional",
    "internacional",
    "editora",
    "traducao",
    "livro",
    "capa",
    "isbn",
    "prefacio",
    "volume",
    "vol",
  ]);
  const tokens = normalizeText(raw)
    .split(" ")
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  return tokens.slice(0, 8).join(" ");
}

function scoreOfflineMatch(query: string, isbn?: string) {
  const normalizedQuery = normalizeText(query);
  const queryTokens = normalizedQuery.split(" ").filter((t) => t.length >= 2);
  let best: (typeof OFFLINE_FALLBACK_CATALOG)[number] | null = null;
  let bestScore = 0;

  for (const item of OFFLINE_FALLBACK_CATALOG) {
    if (isbn && item.isbn === isbn) {
      return { item, score: 1 };
    }
    const haystack = normalizeText(`${item.title} ${item.subtitle ?? ""} ${item.author} ${item.keywords.join(" ")}`);
    let hits = 0;
    for (const token of queryTokens) {
      if (haystack.includes(token)) hits += 1;
    }
    const titleNorm = normalizeText(item.title);
    const exactTitleBonus = normalizedQuery && titleNorm.includes(normalizedQuery) ? 2 : 0;
    const score = queryTokens.length > 0 ? (hits + exactTitleBonus) / (queryTokens.length + 2) : 0;
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return best && bestScore >= 0.34 ? { item: best, score: bestScore } : null;
}

interface GoogleBooksVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    pageCount?: number;
    categories?: string[];
    description?: string;
    industryIdentifiers?: Array<{ type: string; identifier: string }>;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

function toHttpsCover(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/^http:\/\//i, "https://").replace("&edge=curl", "");
}

async function fetchGoogleBooks(query: string, isbn?: string): Promise<IdentifiedBookCandidate[]> {
  const q = isbn ? `isbn:${isbn}` : query;
  if (!q.trim()) return [];
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5&langRestrict=pt`;
  const fallbackUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5`;

  const tryFetch = async (target: string) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(target, { signal: controller.signal, cache: "no-store" });
      if (!res.ok) return [];
      const data = (await res.json()) as { items?: GoogleBooksVolume[] };
      return data.items ?? [];
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };

  let items = await tryFetch(url);
  if (items.length === 0) {
    items = await tryFetch(fallbackUrl);
  }

  return items
    .filter((item) => item.volumeInfo?.title)
    .map((item) => {
      const info = item.volumeInfo!;
      const isbn13 = info.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier;
      const isbn10 = info.industryIdentifiers?.find((i) => i.type === "ISBN_10")?.identifier;
      const category = mapCategoryToPortuguese(info.categories);
      const totalPages = info.pageCount && info.pageCount > 15 ? info.pageCount : 240;
      const title = info.title ?? "Livro sem título";
      return {
        title,
        subtitle: info.subtitle,
        author: info.authors?.join(", ") || "Autor desconhecido",
        isbn: isbn13 || isbn10 || isbn,
        publisher: info.publisher,
        totalPages,
        category,
        coverUrl: toHttpsCover(info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail),
        synopsis: info.description ? info.description.slice(0, 320).trim() : undefined,
        aiTip: generateAiReadingTip(title, category, totalPages),
        confidence: isbn ? 0.96 : 0.85,
        engine: "catalog" as const,
      };
    });
}

interface OpenLibraryDoc {
  title?: string;
  author_name?: string[];
  isbn?: string[];
  publisher?: string[];
  number_of_pages_median?: number;
  subject?: string[];
  cover_i?: number;
}

async function fetchOpenLibrary(query: string, isbn?: string): Promise<IdentifiedBookCandidate[]> {
  const q = isbn ? `isbn:${isbn}` : query;
  if (!q.trim()) return [];
  const url = isbn
    ? `https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&limit=5`
    : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
    return (data.docs ?? [])
      .filter((d) => d.title)
      .map((doc) => {
        const category = mapCategoryToPortuguese(doc.subject);
        const totalPages =
          doc.number_of_pages_median && doc.number_of_pages_median > 15
            ? doc.number_of_pages_median
            : 256;
        const title = doc.title ?? "Livro identificado";
        return {
          title,
          author: doc.author_name?.slice(0, 2).join(", ") || "Autor desconhecido",
          isbn: doc.isbn?.[0] || isbn,
          publisher: doc.publisher?.[0],
          totalPages,
          category,
          coverUrl: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
            : undefined,
          aiTip: generateAiReadingTip(title, category, totalPages),
          confidence: isbn ? 0.93 : 0.8,
          engine: "catalog" as const,
        };
      });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchCatalogBooks(params: {
  query?: string;
  isbn?: string;
}): Promise<IdentifiedBookCandidate[]> {
  const cleanIsbn = params.isbn ? extractIsbnFromText(params.isbn) : undefined;
  const rawQuery = params.query?.trim() ?? "";
  const cleaned = cleanQueryString(rawQuery);
  const queryToUse = cleaned || rawQuery;

  const [googleResults, openLibResults] = await Promise.all([
    fetchGoogleBooks(queryToUse, cleanIsbn),
    fetchOpenLibrary(queryToUse, cleanIsbn),
  ]);

  const combined: IdentifiedBookCandidate[] = [...googleResults, ...openLibResults];

  const offline = scoreOfflineMatch(rawQuery || queryToUse, cleanIsbn);
  if (offline) {
    const { item } = offline;
    const alreadyExists = combined.some(
      (c) => normalizeText(c.title) === normalizeText(item.title)
    );
    if (!alreadyExists) {
      combined.unshift({
        title: item.title,
        subtitle: item.subtitle,
        author: item.author,
        isbn: item.isbn,
        publisher: item.publisher,
        totalPages: item.totalPages,
        category: item.category,
        coverUrl: `https://covers.openlibrary.org/b/isbn/${item.isbn}-L.jpg?default=false`,
        synopsis: item.synopsis,
        aiTip: generateAiReadingTip(item.title, item.category, item.totalPages),
        confidence: 0.91,
        engine: "catalog",
      });
    }
  }

  // Deduplicate by normalized title + author
  const seen = new Set<string>();
  const deduped: IdentifiedBookCandidate[] = [];
  for (const item of combined) {
    const key = `${normalizeText(item.title)}::${normalizeText(item.author)}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
  }
  return deduped.slice(0, 6);
}
