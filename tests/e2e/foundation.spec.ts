import { test,expect } from '@playwright/test';
for(const width of [360,768,1440]){
  test(`G0 responsive ${width}`,async({page})=>{await page.setViewportSize({width,height:900});await page.goto('/');await expect(page.getByRole('heading',{name:'Fondations G0'})).toBeVisible();await expect(page.getByText('API et SQLite disponibles')).toBeVisible();await expect(page.getByLabel('Adresse e-mail')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);});
}
