"use server";

export interface PlayStoreData {
  developer_name: string;
  package_name: string;
  app_name: string;
  total_downloads: string;
  playstore_url: string;
  // Extended fields
  apps_count: number;
  category: string;
  rating: string;
  description: string;
  developer_country: string;
  developer_email: string;
  developer_website: string;
  has_in_app_purchases: boolean;
  last_updated: string;
  content_rating: string;
  all_packages: string[];
  error?: string;
}

function emptyData(): PlayStoreData {
  return {
    developer_name: "",
    package_name: "",
    app_name: "",
    total_downloads: "",
    playstore_url: "",
    apps_count: 0,
    category: "",
    rating: "",
    description: "",
    developer_country: "",
    developer_email: "",
    developer_website: "",
    has_in_app_purchases: false,
    last_updated: "",
    content_rating: "",
    all_packages: [],
  };
}

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

export async function scrapePlayStore(input: string): Promise<PlayStoreData> {
  if (!input || !input.trim()) {
    return { ...emptyData(), error: "Please enter a developer name, app name, package name, or Play Store URL" };
  }

  input = input.trim();

  let packageName = "";
  let isDeveloperUrl = false;
  let developerUrl = "";
  let isSearch = false;

  if (input.includes("play.google.com")) {
    try {
      const url = new URL(input);
      if (url.pathname.includes("/apps/details")) {
        packageName = url.searchParams.get("id") || "";
      } else if (url.pathname.includes("/apps/developer")) {
        isDeveloperUrl = true;
        developerUrl = input;
      } else {
        return { ...emptyData(), error: "Invalid Play Store URL. Use an app or developer URL." };
      }
    } catch {
      return { ...emptyData(), error: "Invalid URL format" };
    }
  } else if (input.match(/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/)) {
    packageName = input;
  } else {
    isSearch = true;
  }

  try {
    if (isDeveloperUrl) {
      return await scrapeDeveloperPage(developerUrl);
    } else if (isSearch) {
      return await searchPlayStore(input);
    } else {
      return await scrapeAppPage(packageName);
    }
  } catch {
    return { ...emptyData(), error: "Failed to fetch Play Store data. Check your input." };
  }
}

async function scrapeAppPage(packageName: string): Promise<PlayStoreData> {
  const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageName)}&hl=en&gl=us`;
  const res = await fetch(url, { headers: HEADERS });

  if (!res.ok) {
    const msg = res.status === 404 ? "App not found on Play Store" : `Play Store returned ${res.status}`;
    return { ...emptyData(), package_name: packageName, error: msg };
  }

  const html = await res.text();
  const data = emptyData();
  data.package_name = packageName;

  // App name from <title>
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) {
    data.app_name = titleMatch[1].replace(/ - Apps on Google Play.*$/i, "").replace(/ - Google Play.*$/i, "").trim();
  }

  // Developer name from developer link or structured data
  const devMatch = html.match(/\/store\/apps\/developer\?id=([^"&]+)/);
  const devId = devMatch ? decodeURIComponent(devMatch[1].replace(/\+/g, " ")) : "";
  const devNameMatch = html.match(/"developer"[^}]*"name"\s*:\s*"([^"]+)"/);
  data.developer_name = devNameMatch ? devNameMatch[1] : devId;

  // Developer URL
  if (devMatch) {
    data.playstore_url = `https://play.google.com/store/apps/developer?id=${devMatch[1]}`;
  }

  // Downloads
  const dlMatch = html.match(/([\d,]+\+?)\s*downloads/i);
  if (dlMatch) {
    data.total_downloads = dlMatch[1];
  } else {
    const dlMatch2 = html.match(/>(\d[\d,]*\+?)<\/div>[^<]*[Dd]ownload/);
    if (dlMatch2) data.total_downloads = dlMatch2[1];
  }

  // Rating
  const ratingMatch = html.match(/(\d\.\d)\s*star/i) || html.match(/"ratingValue"\s*:\s*"?(\d\.?\d?)"?/);
  if (ratingMatch) data.rating = ratingMatch[1];

  // Category / genre
  const catMatch = html.match(/itemprop="genre"[^>]*content="([^"]+)"/) || html.match(/itemprop="genre"[^>]*>([^<]+)</);
  if (catMatch) data.category = catMatch[1];

  // Description from meta
  const descMatch = html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/) || html.match(/<meta[^>]*content="([^"]*)"[^>]*name="description"/);
  if (descMatch) data.description = descMatch[1].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n)));

  // Developer email
  const emailMatch = html.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  if (emailMatch) data.developer_email = emailMatch[1];

  // Developer website
  const webMatch = html.match(/"developerWebsite"\s*:\s*"([^"]+)"/) || html.match(/"url"\s*:\s*"(https?:\/\/(?!play\.google)[^"]+)"/);
  if (webMatch) data.developer_website = webMatch[1];

  // Developer address/country
  const addrMatch = html.match(/"developerAddress"\s*:\s*"([^"]+)"/) || html.match(/developer[- ]?address[^>]*>([^<]+)/i);
  if (addrMatch) {
    const parts = addrMatch[1].split(/[,\n]/).map((s: string) => s.trim()).filter(Boolean);
    if (parts.length > 0) data.developer_country = parts[parts.length - 1];
  }

  // In-app purchases
  data.has_in_app_purchases = html.includes("In-app purchases") || html.includes("in-app purchases");

  // Content rating
  const crMatch = html.match(/content rating[^>]*>([^<]+)/i) || html.match(/"contentRating"\s*:\s*"([^"]+)"/);
  if (crMatch) data.content_rating = crMatch[1].trim();

  // Last updated
  const updMatch = html.match(/Updated on\s*<[^>]*>([^<]+)/) || html.match(/"dateModified"\s*:\s*"([^"]+)"/);
  if (updMatch) data.last_updated = updMatch[1].trim();

  // Scrape developer page for app count
  if (data.playstore_url) {
    try {
      const devData = await scrapeDeveloperPageLight(data.playstore_url);
      data.apps_count = devData.apps_count;
      data.all_packages = devData.all_packages;
      if (!data.developer_country && devData.developer_country) {
        data.developer_country = devData.developer_country;
      }
    } catch {
      // developer page is optional
    }
  }

  return data;
}

async function scrapeDeveloperPageLight(url: string): Promise<{ apps_count: number; all_packages: string[]; developer_country: string }> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) return { apps_count: 0, all_packages: [], developer_country: "" };

  const html = await res.text();
  const packages = new Set<string>();
  const pkgMatches = html.matchAll(/\/store\/apps\/details\?id=([a-zA-Z][a-zA-Z0-9_.]+)/g);
  for (const m of pkgMatches) {
    packages.add(m[1]);
  }

  let country = "";
  const addrMatch = html.match(/"developerAddress"\s*:\s*"([^"]+)"/) || html.match(/developer[- ]?address[^>]*>([^<]+)/i);
  if (addrMatch) {
    const parts = addrMatch[1].split(/[,\n]/).map((s: string) => s.trim()).filter(Boolean);
    if (parts.length > 0) country = parts[parts.length - 1];
  }

  return { apps_count: packages.size, all_packages: [...packages], developer_country: country };
}

async function searchPlayStore(query: string): Promise<PlayStoreData> {
  const searchUrl = `https://play.google.com/store/search?q=${encodeURIComponent(query)}&c=apps&hl=en&gl=us`;
  const res = await fetch(searchUrl, { headers: HEADERS });

  if (!res.ok) {
    return { ...emptyData(), error: `Play Store search returned ${res.status}` };
  }

  const html = await res.text();
  const pkgMatch = html.match(/\/store\/apps\/details\?id=([a-zA-Z][a-zA-Z0-9_.]+)/);
  if (!pkgMatch) {
    return { ...emptyData(), error: `No apps found for "${query}"` };
  }

  return await scrapeAppPage(pkgMatch[1]);
}

async function scrapeDeveloperPage(url: string): Promise<PlayStoreData> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    return { ...emptyData(), playstore_url: url, error: `Play Store returned ${res.status}` };
  }

  const html = await res.text();
  const data = emptyData();
  data.playstore_url = url;

  // Developer name from title
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) {
    data.developer_name = titleMatch[1].replace(/ - Apps on Google Play.*$/i, "").replace(/ - Google Play.*$/i, "").trim();
  }

  // Count all unique packages
  const packages = new Set<string>();
  const pkgMatches = html.matchAll(/\/store\/apps\/details\?id=([a-zA-Z][a-zA-Z0-9_.]+)/g);
  for (const m of pkgMatches) {
    packages.add(m[1]);
  }
  data.apps_count = packages.size;
  data.all_packages = [...packages];

  if (packages.size > 0) {
    data.package_name = data.all_packages[0];

    // Scrape first app for full details
    try {
      const appData = await scrapeAppPage(data.all_packages[0]);
      data.app_name = appData.app_name;
      data.total_downloads = appData.total_downloads;
      data.rating = appData.rating;
      data.category = appData.category;
      data.description = appData.description;
      data.developer_email = appData.developer_email;
      data.developer_website = appData.developer_website;
      data.has_in_app_purchases = appData.has_in_app_purchases;
      data.content_rating = appData.content_rating;
      data.last_updated = appData.last_updated;
      if (appData.developer_country) data.developer_country = appData.developer_country;
    } catch {
      // ignore
    }
  }

  // Developer address
  const addrMatch = html.match(/"developerAddress"\s*:\s*"([^"]+)"/) || html.match(/developer[- ]?address[^>]*>([^<]+)/i);
  if (addrMatch && !data.developer_country) {
    const parts = addrMatch[1].split(/[,\n]/).map((s: string) => s.trim()).filter(Boolean);
    if (parts.length > 0) data.developer_country = parts[parts.length - 1];
  }

  return data;
}
