/** This page's address with a list at `page`: the first one is the address without the parameter. */
const buildPageUrl = (pageParam: string, page: number): string => {
  if (typeof window === 'undefined') {
    return '';
  }

  const url = new URL(window.location.href);
  if (page <= 1) {
    url.searchParams.delete(pageParam);
  } else {
    url.searchParams.set(pageParam, String(page));
  }

  return `${url.pathname}${url.search}`;
};

export default buildPageUrl;
