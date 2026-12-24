import { expect, type Page } from '@playwright/test';
import { MainNav } from './MainNav';

/** Sign-in, sign-out and navigation steps of the demo, in the UI. */
export class DemoSession {
  constructor(private readonly page: Page) {}

  async signIn(username: string, password: string): Promise<void> {
    await this.page.goto('/fleet');
    await expect(this.page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await this.page.getByLabel('Username').fill(username);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Sign in' }).click();
    // The sign-in opens the page the user asked for; How to use is in the ? menu.
    await expect(this.page.getByRole('heading', { level: 1, name: 'Fleet', exact: true })).toBeVisible();
  }

  /**
   * Selects a project in the header picker. The pages then show only its
   * records, and the URL carries it (`?project=`).
   */
  async chooseProject(slug: string): Promise<void> {
    await this.page.getByRole('button', { name: /^Project: / }).click();
    // The search also matches the slug; the URL check below catches a wrong pick.
    await this.page.getByLabel('Search projects').fill(slug);
    await this.page.getByRole('listbox', { name: 'Projects' }).getByRole('option').first().click();
    await expect(this.page).toHaveURL(new RegExp(`[?&]project=${slug}(&|$)`));
  }

  async signOut(): Promise<void> {
    await this.page.getByRole('button', { name: 'Sign out' }).click();
    await expect(this.page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  }

  async open(link: string, heading: string): Promise<void> {
    await (await new MainNav(this.page).link(link)).click();
    // A real model on the same machine slows every request; give a page a minute.
    await expect(this.page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible({ timeout: 60_000 });
  }

  /** Opens a version of an agent, on one tab of its page; returns when its state line shows. */
  async openVersion(project: string, agent: string, number: number, tab = 'overview'): Promise<void> {
    await this.page.goto(`/agents/${project}/${agent}?v=${number}&tab=${tab}`);
    await expect(this.page.getByText(`${project}/${agent}@v${number}`).first()).toBeVisible();
  }

  /**
   * Picks a model in the Model field. The field is a text box until the
   * gateway's model list loads, so the step waits for the select.
   */
  async selectModel(model: string): Promise<void> {
    const field = this.page.getByRole('combobox', { name: 'Model', exact: true });
    await expect(field).toBeVisible();
    await field.selectOption(model);
  }
}
