import { expect, type Page } from '@playwright/test';

/**
 * Nothing on the page scrolls sideways: neither the document nor any inner
 * scroll container (a table wrapper, a card, a list). Reports the offenders.
 */
export async function expectNoHorizontalOverflow(page: Page) {
  const offenders = await page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth - root.clientWidth > 1)
      found.push(`document (${root.scrollWidth} > ${root.clientWidth})`);
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      const { overflowX } = getComputedStyle(element);
      if (
        (overflowX === 'auto' || overflowX === 'scroll') &&
        element.scrollWidth - element.clientWidth > 1
      ) {
        found.push(`<${element.tagName.toLowerCase()} class="${element.className}">`.slice(0, 160));
      }
    }
    return found;
  });
  expect(offenders).toEqual([]);
}
