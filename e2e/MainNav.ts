import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The top bar. A page link is either in the bar or in the menu of its
 * group (Gates, Data, Build, Labs, Operate); How to use is in the ? menu.
 */
export class MainNav {
  constructor(private readonly page: Page) {}

  get bar(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' });
  }

  /** The link of a page, made visible: opens its group menu when necessary. */
  async link(name: string): Promise<Locator> {
    if (name === 'How to use') {
      await this.page.getByRole('button', { name: 'Help', exact: true }).click();
      return this.page.getByRole('dialog', { name: 'Help' }).getByRole('link', { name: /How to use/ });
    }
    const direct = this.bar.getByRole('link', { name, exact: true });
    if (await direct.isVisible()) return direct;
    const menus = this.bar.getByRole('button');
    for (let index = 0; index < (await menus.count()); index += 1) {
      const menu = menus.nth(index);
      if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
      if (await direct.isVisible()) return direct;
      await menu.click();
    }
    await expect(direct, `no link "${name}" in the top bar`).toBeVisible();
    return direct;
  }

  /** The links of one group menu; an empty list when the group is not there. */
  async linksOf(group: string): Promise<Locator> {
    const menu = this.bar.getByRole('button', { name: group, exact: true });
    if ((await menu.count()) > 0 && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
    return this.bar;
  }
}
