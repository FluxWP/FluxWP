// Navigate the real wizard. Hold the first apply request for the installation
// screenshot, then discard it when the page closes; never change fixture content.
async function wizardView(page, view) {
 const step=name=>page.locator(`.flxkw-main[data-step="${name}"]`);
 const next=()=>page.locator('.flxkw-bar [data-slot=button]').last().click();
 await page.locator('.flxkw-main[data-step="intro"]').waitFor({timeout:20000});
 const terms=page.locator('.flxkw-consent input[type=checkbox]').first();
 if(!await terms.isChecked())await page.locator('.flxkw-consent .chk').first().click({position:{x:8,y:8}});
 await page.locator('.flxkw-intro .flxkw-acts [data-slot=button]').first().click();
 await page.locator('.flxkw-bar').waitFor({timeout:20000});
 if(view==='base')return;
 if(await step('base').count())await next();
 if(view==='plugins')return;
 for(let i=0;i<20&&!await step('appearance').count();i++)await next();
 if(!await step('appearance').count())throw Error('Appearance step was not reached');
 if(view==='appearance')return;
 if(view!=='install')throw Error('Unknown wizard view');
 // Leave the actual request pending, without a fabricated response or HTML.
 await page.route(/graphql/,route=>(route.request().postData()||'').includes('FlxSetupWizardStep')?undefined:route.continue());
 for(let i=0;i<8&&!await step('install').count();i++)await next();
 await step('install').waitFor();
 await page.waitForTimeout(1500);
}
module.exports={wizardView};
