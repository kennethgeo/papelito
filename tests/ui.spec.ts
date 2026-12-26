import { test, expect } from "@playwright/test";
import fs from 'node:fs';
import sharp from 'sharp';
import path from 'node:path';
import { build as viteBuild } from 'vite';

test('calendario privado y presupuesto acordado con confirmación',async({page})=>{
  await page.getByRole('button',{name:'Crear intercambio',exact:true}).click();
  await page.getByLabel('¿Cómo se llama el intercambio?').fill('Fiesta de presupuesto');
  await page.getByLabel('¿Cuándo se entregan los regalos?').fill('2099-12-24');
  await page.getByRole('button',{name:'Revisar mi intercambio',exact:true}).click();
  await page.getByRole('button',{name:'Crear intercambio',exact:true}).click();
  await page.getByText('Guardar la fecha en mi calendario',{exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar para mi calendario',exact:true}).click();
  const file=await download;const content=fs.readFileSync((await file.path())!,'utf8');
  expect(content).toContain('DTSTART;VALUE=DATE:20991224');
  expect(content).toContain('SUMMARY:Fiesta de presupuesto');
  expect(content).not.toMatch(/unirse\/|receiver|Kenneth/);
  await expect(page.getByRole('link',{name:'Preparar en Google Calendar ↗',exact:true})).toHaveAttribute('href',/^https:\/\/calendar.google.com\/calendar\/render\?/);
  await page.getByText('Acordar el presupuesto',{exact:true}).click();
  const poll=page.locator('.budget-sheet');
  await poll.getByRole('button',{name:'Abrir encuesta',exact:true}).click();
  await poll.getByRole('button',{name:/10.*000.*0 votos/}).click();
  await expect(poll.getByRole('button',{name:/Tu voto/})).toHaveAttribute('aria-pressed','true');
  await poll.getByRole('combobox',{name:'Presupuesto que se aplicará',exact:true}).selectOption('10000');
  await poll.getByRole('button',{name:'Cerrar encuesta',exact:true}).click();
  await expect(poll.getByRole('status')).toHaveCount(0);
  await poll.getByRole('button',{name:'Confirmar presupuesto',exact:true}).click();
  await expect(poll.getByRole('status')).toContainText('Presupuesto acordado:');
  // Reglas y cupos se editan en «Administrar intercambio › Personas e invitaciones».
  await page.getByRole('button',{name:'Administrar intercambio',exact:true}).click();
  await page.getByRole('button',{name:/^Personas e invitaciones/}).click();
  await page.getByLabel('Cantidad máxima de participantes',{exact:true}).fill('3');
  await page.getByLabel('Reglas para este grupo',{exact:true}).fill('Regalo envuelto sin nombre, listo para sorprender.');
  await page.getByRole('button',{name:'Guardar reglas y cupos',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Reglas y capacidad guardadas.'})).toBeVisible();
  // Quien participa las consulta desde el intercambio.
  await page.getByRole('button',{name:'Volver al menú',exact:true}).click();
  await page.getByRole('button',{name:'Volver al intercambio',exact:true}).click();
  await page.getByText('Reglas y cupos del intercambio',{exact:true}).click();
  await expect(page.locator('.group-rules-paper')).toContainText('Regalo envuelto sin nombre');
  await page.getByRole('button',{name:/Marcar reglas leídas para/}).click();
  await expect(page.getByText(/1 de 1 personas marcaron esta versión/)).toBeVisible();
  await page.getByText('¿Nos vemos en la entrega?',{exact:true}).click();
  await page.getByRole('button',{name:'No voy',exact:true}).click();
  await expect(page.getByRole('button',{name:'No voy',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('status').filter({hasText:'Tu participación en el sorteo se conserva.'})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'Intercambios',exact:true}).click();
  await page.getByRole('button',{name:/Fiesta de presupuesto/}).click();
  await page.getByText('Reglas y cupos del intercambio',{exact:true}).click();
  await expect(page.locator('.group-rules-paper')).toContainText('Regalo envuelto sin nombre');
  await page.getByText('¿Nos vemos en la entrega?',{exact:true}).click();
  await expect(page.getByRole('button',{name:'No voy',exact:true})).toHaveAttribute('aria-pressed','true');
  // Nombre, fechas, presupuesto y descripción, juntos en «Datos del intercambio».
  await page.getByRole('button',{name:'Administrar intercambio',exact:true}).click();
  await page.getByRole('button',{name:/^Datos del intercambio/}).click();
  await page.getByRole('button',{name:'Cambiar nombre del intercambio',exact:true}).click();
  await page.getByLabel('Nuevo nombre del intercambio',{exact:true}).fill('Fiesta con mi gente');
  await page.getByRole('button',{name:'Guardar nombre',exact:true}).click();
  await expect(page.locator('.admin-current')).toHaveText('Fiesta con mi gente');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Datos del intercambio',level:1})).toBeVisible();
  await expect(page.locator('.admin-current')).toHaveText('Fiesta con mi gente');
  const details = page.locator('.exchange-details-editor');
  await details.getByLabel('Fecha de entrega o reunión').fill('2099-12-26');
  await details.getByLabel('Cierre de inscripciones').fill('2099-12-27');
  await details.getByRole('button', {name:'Guardar datos del intercambio'}).click();
  await expect(details.getByRole('alert')).toContainText('La inscripción debe cerrar antes');
  await details.getByLabel('Cierre de inscripciones').fill('2099-12-20');
  await details.getByLabel('Presupuesto por regalo (CRC)', {exact:true}).fill('17500');
  await details.getByLabel('Descripción (opcional)', {exact:true}).fill('Podemos reunirnos en el salón.');
  await details.getByRole('button', {name:'Guardar datos del intercambio'}).click();
  await expect(details.getByRole('status')).toHaveText('Datos del intercambio guardados.');
  await page.getByRole('button',{name:'Volver al menú',exact:true}).click();
  await page.getByRole('button',{name:'Volver al intercambio',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Fiesta con mi gente',level:1})).toBeVisible();
  await expect(page.getByRole('region', { name: 'Nota de quien organiza' })).toContainText('Podemos reunirnos en el salón.');
  await expect(page.locator('.event-facts')).toContainText(/17\s?500/);
  await page.getByRole('button',{name:'Administrar intercambio',exact:true}).click();
  await page.getByRole('button',{name:/^Datos del intercambio/}).click();
  await expect(details.getByLabel('Fecha de entrega o reunión')).toHaveValue('2099-12-26');
  await expect(details.getByLabel('Cierre de inscripciones')).toHaveValue('2099-12-20');
  await noOverflow(page);
});

test('preferencias, guía, ayuda y copia cifrada de lectura sin conexión', async ({page,context})=>{
  await page.getByRole('button',{name:'Mi cuenta',exact:true}).click();
  await page.getByText('Verlo a tu manera',{exact:true}).click();
  await page.getByLabel('Texto más grande',{exact:true}).check();
  await page.getByLabel('Mayor contraste',{exact:true}).check();
  await page.getByLabel('Reducir animaciones',{exact:true}).check();
  await noOverflow(page);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-large-text','true');
  await expect(page.locator('html')).toHaveAttribute('data-high-contrast','true');
  await page.getByRole('button',{name:'Mi cuenta',exact:true}).click();
  await page.getByText('Guía y ayuda',{exact:true}).click();
  await page.getByRole('button',{name:'Ver guía inicial',exact:true}).click();
  await expect(page.getByRole('complementary',{name:'Guía de Papelito'})).toBeVisible();
  await page.getByRole('button',{name:'Omitir guía',exact:true}).click();
  await page.getByLabel('Buscar ayuda',{exact:true}).fill('passkey');
  await expect(page.getByText('Entrar a mi cuenta',{exact:true})).toBeVisible();
  await page.getByText('Reportar un problema',{exact:true}).click();
  await page.getByLabel('¿Qué estabas intentando hacer y qué ocurrió?',{exact:true}).fill('Reporte ficticio que no se envía desde la demo.');
  await page.getByRole('button',{name:'Revisar reporte',exact:true}).click();
  await expect(page.getByText('Estás en la demo. No se envía este reporte.',{exact:true})).toBeVisible();
  await page.getByText('Mi copia privada sin conexión',{exact:true}).click();
  await page.getByLabel('Elegí una clave local',{exact:true}).fill('Solo para prueba E2E');
  await page.getByLabel('Repetí la clave local',{exact:true}).fill('Solo para prueba E2E');
  await page.getByLabel('Quiero guardar esta copia cifrada y entiendo que puede haber cambios posteriores.',{exact:true}).check();
  await page.getByRole('button',{name:'Guardar copia privada',exact:true}).click();
  await expect(page.getByRole('link',{name:'Abrir copia de lectura',exact:true})).toBeVisible();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise<void>(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true}));});
  await page.getByRole('link',{name:'Abrir copia de lectura',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tu papelito, a mano.',exact:true})).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Clave local de la copia',{exact:true}).fill('Solo para prueba E2E');
  await page.getByRole('button',{name:'Abrir mi copia',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tu copia de lectura',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Mis deseos',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Bloquear copia',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tu copia de lectura',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Eliminar copia local',exact:true}).click();
  await expect(page.getByRole('status')).toHaveText('Copia eliminada de este navegador.');
  await context.setOffline(false);
});

// Every test also checks the report-only CSP: nothing the app does may be
// reported, so the policy can later be enforced without breaking a flow.
const policyViolations = new WeakMap<import("@playwright/test").Page, string[]>();
test.beforeEach(async ({ page }, info) => {
  const violations: string[] = [];
  policyViolations.set(page, violations);
  await page.exposeBinding("__papelitoPolicyViolation", (_source, text: string) => { violations.push(text); });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      (window as unknown as { __papelitoPolicyViolation: (text: string) => void }).__papelitoPolicyViolation(`${event.effectiveDirective} ${event.blockedURI} (${event.disposition}) ${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`);
    });
  });
  const checkingInstall = info.title.startsWith('instalación inicial:');
  if (!checkingInstall) await page.addInitScript(() => localStorage.setItem('papelito-demo-install-welcome-v1','yes'));
  await page.goto("/?mode=demo");
  if (checkingInstall) {
    await expect(page.getByRole('dialog',{name:'Tu papelito, a un toque.'})).toBeVisible();
    return;
  }
  await expect(
    page.getByRole("button", { name: "Crear intercambio", exact: true }),
  ).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(policyViolations.get(page) ?? [], "la política de seguridad en modo reporte no debe registrar violaciones").toEqual([]);
});

async function noOverflow(page: import("@playwright/test").Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test('instalación inicial: guía, teclado, cierre y recuerdo sin pedir notificaciones',async({page})=>{
  const popup=page.getByRole('dialog',{name:'Tu papelito, a un toque.'});
  await expect(popup).toContainText('sin buscar el enlace');
  expect(await page.evaluate(()=>!!document.activeElement?.closest('dialog'))).toBe(true);
  await popup.getByRole('button',{name:'Instalar Papelito',exact:true}).click();
  await expect(popup.getByRole('heading',{name:'iPhone o iPad'})).toBeVisible();
  await expect(popup.getByRole('heading',{name:'Android',exact:true})).toBeVisible();
  for(let i=0;i<7;i++)await page.keyboard.press('Tab');
  expect(await page.evaluate(()=>!!document.activeElement?.closest('dialog'))).toBe(true);
  await noOverflow(page);
  expect(await page.evaluate(()=>Notification.permission)).not.toBe('granted');
  await page.keyboard.press('Escape');
  await expect(popup).not.toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Crear intercambio',exact:true})).toBeVisible();
  await expect(popup).not.toBeVisible();
  await page.getByRole('button',{name:'Mi cuenta',exact:true}).click();
  await expect(page.getByRole('button',{name:'Instalar Papelito',exact:true})).toBeVisible();
});

test('instalación inicial: instalación nativa solo al pulsar y cierre al instalar',async({page})=>{
  await page.evaluate(()=>{
    const event=new Event('beforeinstallprompt',{cancelable:true});
    Object.assign(window,{__installCalls:0});
    Object.assign(event,{prompt:async()=>{(window as unknown as {__installCalls:number}).__installCalls++;},userChoice:Promise.resolve({outcome:'accepted'})});
    window.dispatchEvent(event);
  });
  expect(await page.evaluate(()=>(window as unknown as {__installCalls:number}).__installCalls)).toBe(0);
  const popup=page.getByRole('dialog',{name:'Tu papelito, a un toque.'});
  await popup.getByRole('button',{name:'Instalar Papelito',exact:true}).click();
  await expect(popup.getByRole('status')).toContainText('Solicitud aceptada');
  expect(await page.evaluate(()=>(window as unknown as {__installCalls:number}).__installCalls)).toBe(1);
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
  await expect(popup).not.toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Crear intercambio',exact:true})).toBeVisible();
  await expect(popup).not.toBeVisible();
});

test('instalación inicial: no aparece dentro de la app instalada',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.removeItem('papelito-demo-install-welcome-v1');
    Object.defineProperty(navigator,'standalone',{value:true,configurable:true});
  });
  await page.reload();
  await expect(page.getByRole('button',{name:'Crear intercambio',exact:true})).toBeVisible();
  await expect(page.getByRole('dialog',{name:'Tu papelito, a un toque.'})).not.toBeVisible();
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('papelito-demo-install-welcome-v1'))).toBe('yes');
});

test("crear en dos pasos, corregir errores y conservar tema manual", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Crear intercambio", exact: true })
    .click();
  await page.getByRole("button", { name: "Revisar mi intercambio" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Revisemos estos detalles" }),
  ).toContainText("Poné un nombre");
  await page
    .getByLabel("¿Cómo se llama el intercambio?")
    .fill("Fiesta de familia y amistades con un nombre bastante largo");
  await page.getByLabel("¿Cuándo se entregan los regalos?").fill("2099-12-24");
  await page.getByRole("button", { name: "Cumpleaños", exact: true }).click();
  await page.getByLabel("¿Cuándo se entregan los regalos?").fill("2099-02-14");
  await expect(
    page.getByRole("button", { name: "Cumpleaños", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await noOverflow(page);
  await page.getByRole("button", { name: "Revisar mi intercambio" }).click();
  await expect(
    page.getByRole("heading", { name: "Así queda tu invitación." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Editar detalles", exact: true })
    .click();
  await expect(page.getByLabel("¿Cómo se llama el intercambio?")).toHaveValue(
    /Fiesta de familia/,
  );
  await page.getByRole("button", { name: "Revisar mi intercambio" }).click();
  await page
    .getByRole("button", { name: "Crear intercambio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Fiesta de familia/, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Faltan 2 para sortear." }),
  ).toBeVisible();
  // Sin gente suficiente, la acción destacada es invitar y no hay un sorteo deshabilitado a la vista.
  await expect(page.locator(".stage-card").getByRole("button", { name: "Invitar personas", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Preparar sorteo", exact: true })).toHaveCount(0);
  await noOverflow(page);
});

test("deseo rápido, selección persistente, edición y borrado confirmado", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
  await page
    .getByLabel("Idea de regalo", { exact: true })
    .fill("Una plantita y una maceta amarilla");
  // Por defecto se comparte en todos los intercambios disponibles; acá se quitan todos para guardarla en privado.
  await expect(page.locator(".wish-composer .share-summary")).toHaveText(/^Se compartirá en tus \d+ intercambios disponibles\. Podés quitar los que querás aquí\.$/);
  await untickAll(page.locator(".wish-composer"));
  await expect(page.locator(".wish-composer .share-summary")).toHaveText("No se compartirá en ningún intercambio: quedará solo en Mis deseos.");
  await page.getByRole("button", { name: "Guardar solo en Mis deseos", exact: true }).click();
  const card = page
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", {
        name: "Una plantita y una maceta amarilla",
      }),
    });
  await expect(card).toBeVisible();
  // Guardada en privado: para compartirla después, los destinos aparecen solo al pedirlos.
  await expect(card).toContainText("Solo en tu lista. Nadie más la ve.");
  await expect(page.getByLabel("Idea de regalo", { exact: true })).toBeFocused();
  const shareToggle = card.getByRole("button", { name: "Compartir en un intercambio", exact: true });
  await expect(card.getByRole("button", { name: /^Compartir en Navidad/ })).toHaveCount(0);
  await shareToggle.click();
  await expect(shareToggle).toHaveAttribute("aria-expanded", "true");
  await card.getByRole("button", { name: "Compartir en Navidad en Familia Carvajal" }).click();
  const navidad = card.locator(".wish-share-chip").filter({ hasText: "Navidad en Familia Carvajal" });
  await expect(navidad).toBeVisible();
  await expect(card.getByRole("status")).toContainText("Compartida en Navidad en Familia Carvajal.");
  await page.reload();
  await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
  await expect(navidad).toBeVisible();
  await page.evaluate(() => {
    const key = "el_lazo_demo_exchanges_v1";
    const exchanges = JSON.parse(localStorage.getItem(key) ?? "[]") as Array<{ name: string; status: string }>;
    const exchange = exchanges.find((item) => item.name === "Navidad en Familia Carvajal");
    if (!exchange) throw new Error("Intercambio de demostración ausente.");
    exchange.status = "finalizado";
    localStorage.setItem(key, JSON.stringify(exchanges));
  });
  await page.reload();
  await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
  // Un grupo cerrado no acepta ideas nuevas, pero la ya compartida se puede retirar.
  await expect(navidad).toContainText("Cerró");
  await card.getByRole("button", { name: "Compartir en un intercambio", exact: true }).click();
  await expect(card.getByRole("button", { name: "Compartir en Navidad en Familia Carvajal" })).toHaveCount(0);
  await card.getByRole("button", { name: "Retirar «Una plantita y una maceta amarilla» de Navidad en Familia Carvajal" }).click();
  await expect(card.getByText("Si la retirás no vas a poder volver a compartirla ahí.")).toBeVisible();
  await card.getByRole("button", { name: "Sí, retirar", exact: true }).click();
  await expect(navidad).toHaveCount(0);
  await expect(card.getByRole("status")).toContainText("Retirada de Navidad en Familia Carvajal");
  // Los destinos siguen abiertos: el grupo cerrado aparece con su motivo, sin botón.
  await expect(card.getByRole("button", { name: "Compartir en un intercambio", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(card.locator(".share-blocked")).toContainText("Navidad en Familia Carvajal: El intercambio cerró y ya no acepta ideas nuevas.");
  await expect(card.getByRole("button", { name: "Compartir en Navidad en Familia Carvajal" })).toHaveCount(0);
  await card
    .getByRole("button", {
      name: "Editar Una plantita y una maceta amarilla",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Agregar enlace", exact: true }).click();
  await page
    .getByLabel("Enlace al regalo", { exact: false })
    .fill("javascript:alert(1)");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "El enlace debe" }),
  ).toContainText("https://");
  await expect(page.getByLabel("Idea de regalo", { exact: true })).toHaveValue(
    "Una plantita y una maceta amarilla",
  );
  await page
    .getByLabel("Enlace al regalo", { exact: false })
    .fill("https://example.com/regalo");
  await page.getByRole("button", { name: "Agregar precio", exact: true }).click();
  await page.getByLabel("Precio aproximado", { exact: true }).fill("0");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(card.getByRole("link", { name: "Ver regalo" })).toHaveAttribute(
    "href",
    "https://example.com/regalo",
  );
  await noOverflow(page);
  await card
    .getByRole("button", {
      name: "Borrar Una plantita y una maceta amarilla",
      exact: true,
    })
    .click();
  await card.getByRole("button", { name: "Conservar idea" }).click();
  await expect(card).toBeVisible();
  await card
    .getByRole("button", {
      name: "Borrar Una plantita y una maceta amarilla",
      exact: true,
    })
    .click();
  await card
    .getByRole("button", { name: "Sí, borrar idea", exact: true })
    .click();
  await expect(card).toHaveCount(0);
});

test("cuenta, guía de instalación y borrador durante desconexión", async ({
  page,
  context,
}) => {
  await page.getByRole("button", { name: "Mi cuenta", exact: true }).click();
  await page
    .getByText("Cómo agregarla en mi teléfono", { exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "iPhone o iPad" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Android", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
  await page
    .getByLabel("Idea de regalo", { exact: true })
    .fill("Mi idea sigue aquí");
  await context.setOffline(true);
  await expect(
    page.getByRole("status").filter({ hasText: "Sin conexión." }),
  ).toBeVisible();
  await expect(page.getByLabel("Idea de regalo", { exact: true })).toHaveValue(
    "Mi idea sigue aquí",
  );
  await context.setOffline(false);
  await expect(
    page.getByRole("status").filter({ hasText: "Volvió la conexión." }),
  ).toBeVisible();
  await expect(page.getByLabel("Idea de regalo", { exact: true })).toHaveValue(
    "Mi idea sigue aquí",
  );
});

test('gustos, instalación visible, mensajes de demo, QR y nueva edición', async ({ page, context }) => {
  await page.getByRole('button', { name: 'Instalar Papelito', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'iPhone o iPad' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Android', exact: true })).toBeVisible();
  expect(await page.evaluate(() => Notification.permission)).not.toBe('granted');
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();
  await page.getByLabel('Mis gustos y pasatiempos', { exact: true }).fill('Libros, plantas y rompecabezas');
  await page.getByLabel('Prefiero no recibir', { exact: true }).fill('Perfumes');
  await page.getByRole('button', { name: 'Guardar mis gustos' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Tus gustos quedaron guardados' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();
  await expect(page.getByLabel('Mis gustos y pasatiempos', { exact: true })).toHaveValue('Libros, plantas y rompecabezas');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Intercambios', exact: true }).click();
  await page.getByRole('button', { name: 'Ver intercambio', exact: true }).click();
  const chat = page.locator('.anonymous-sheet');
  await chat.getByText('Avisarme cuando llegue un mensaje',{exact:true}).click();
  await expect(chat.getByText('Los avisos no muestran nombres ni mensajes privados.',{exact:false})).toBeVisible();
  await chat.getByRole('button',{name:'Activar notificaciones',exact:true}).click();
  await expect(chat.getByRole('status')).toContainText('En la demo no se solicitan permisos ni se envían avisos.');
  expect(await page.evaluate(() => Notification.permission)).not.toBe('granted');
  await chat.getByLabel('Tu mensaje', { exact: true }).fill('¿Preferís azul o verde?');
  await chat.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(chat.getByText('¿Preferís azul o verde?', { exact: true })).toBeVisible();
  await chat.getByRole('button', { name: 'Quien me regala', exact: true }).click();
  await expect(chat.getByText('¿Preferís azul o verde?', { exact: true })).toHaveCount(0);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Intercambios', exact: true }).click();
  await page.getByRole('button', { name: 'Crear intercambio', exact: true }).click();
  await page.getByLabel('¿Cómo se llama el intercambio?').fill('Grupo para repetir');
  await page.getByRole('button', { name: 'Revisar mi intercambio' }).click();
  await page.getByRole('button', { name: 'Crear intercambio', exact: true }).click();
  // La invitación (con su QR) está en «Administrar intercambio › Personas e invitaciones».
  await page.locator('.stage-card').getByRole('button', { name: 'Invitar personas', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Compartir invitación', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Mostrar QR de invitación' }).click();
  await expect(page.getByRole('img', { name: 'Código QR para unirse a Grupo para repetir' })).toHaveAttribute('src', /^data:image\/png;base64,/);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Volver al menú', exact: true }).click();
  await page.getByRole('button', { name: /^Nueva edición/ }).click();
  await page.getByLabel('Nombre de la nueva edición').fill('Segunda edición');
  await page.getByRole('button', { name: 'Crear nueva edición' }).click();
  await expect(page.getByRole('heading', { name: 'Segunda edición', exact: true })).toBeVisible();
  await noOverflow(page);
  await context.clearPermissions();
});

test('Atrás del sistema, recarga y foco conservan la vista sin datos privados en la URL', async ({ page }) => {
  await page.locator('.paper-invitation').first().click();
  const heading = page.getByRole('heading', { level: 1 }).first();
  await expect(heading).toBeVisible();
  const exchangeName = await heading.innerText();
  expect(page.url()).toMatch(/vista=intercambio&intercambio=/);
  await expect(page).toHaveTitle(new RegExp(exchangeName.slice(0, 12)));
  await page.getByRole('button', { name: 'Mis deseos', exact: true }).click();
  await expect(page).toHaveURL(/vista=deseos/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('heading', { name: exchangeName, level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: exchangeName, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: '← Mis intercambios' }).click();
  await expect(page).not.toHaveURL(/vista=/);
  await expect(page.getByRole('button', { name: 'Crear intercambio', exact: true })).toBeVisible();
  expect(decodeURIComponent(page.url())).not.toMatch(/regalo|deseo=|asignaci|alias|@/i);
  await noOverflow(page);
});

test('la vista previa de tiendas solo se ofrece donde el servidor puede consultarla', async ({ page }) => {
  await page.getByRole('button', { name: 'Mis deseos', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar enlace', exact: true }).click();
  await page.getByLabel('Enlace al regalo', { exact: false }).fill('https://tienda.example/producto');
  const button = page.getByRole('button', { name: 'Preparar vista previa del enlace' });
  // The Workers bundle cannot pin DNS for store lookups; next start can.
  if (process.env.PAPELITO_E2E_WORKERD === '1') await expect(button).toHaveCount(0);
  else await expect(button).toBeVisible();
});

test('la navegación inferior se oculta solo con teclado en pantalla y no tapa campos', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'Mis deseos', exact: true }).click();
  if (!testInfo.project.name.startsWith('mobile')) {
    await expect(page.locator('.paper-navigation')).toBeHidden();
    const headerNav = page.locator('.paper-header-nav');
    await expect(headerNav).toBeVisible();
    const navBox = await headerNav.boundingBox();
    const fieldBox = await page.getByLabel('Idea de regalo', { exact: true }).boundingBox();
    expect(navBox && fieldBox && navBox.y + navBox.height <= fieldBox.y).toBe(true);
    return;
  }
  const nav = page.locator('.paper-navigation');
  const field = page.getByLabel('Idea de regalo', { exact: true });
  await field.focus();
  await expect(nav).toBeVisible(); // focusing a field without a keyboard (desktop, emulation) keeps it
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { configurable: true, get: () => window.innerHeight - 320 });
    viewport.dispatchEvent(new Event('resize'));
  });
  await expect(nav).toBeHidden();
  await page.getByRole('heading', { level: 1 }).first().focus();
  await expect(nav).toBeVisible();
  await page.evaluate(() => { const viewport = window.visualViewport!; Reflect.deleteProperty(viewport, 'height'); viewport.dispatchEvent(new Event('resize')); });
  const layout = await page.evaluate(() => {
    const navBox = document.querySelector('.paper-navigation')!.getBoundingClientRect();
    return { navTop: navBox.top, scrollPadding: getComputedStyle(document.documentElement).scrollPaddingBottom };
  });
  expect(parseFloat(layout.scrollPadding)).toBeGreaterThanOrEqual(96);
  expect(layout.navTop).toBeGreaterThan(0);
});

test('guía solo en la lista y página de error 404 en español', async ({ page }) => {
  await expect(page.getByRole('complementary', { name: 'Guía de Papelito' })).toBeVisible();
  await page.getByRole('button', { name: 'Mis deseos', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Guía de Papelito' })).toHaveCount(0);
  const missing = await page.goto('/esta-pagina-no-existe');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'No encontramos esta página', level: 1 })).toBeVisible();
});

test('acceso: Google primero, luego correo y la passkey como opción secundaria', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.paper-access');
  const google = card.getByRole('button', { name: 'Continuar con Google' });
  const email = card.getByLabel('Correo electrónico');
  await expect(google).toBeVisible();
  const [googleBox, emailBox] = [await google.boundingBox(), await email.boundingBox()];
  expect(googleBox!.y).toBeLessThan(emailBox!.y);
  await noOverflow(page);
});

test('cabeceras de seguridad: CSP en modo reporte, Permissions-Policy y detección de recursos externos', async ({ page }) => {
  const response = await page.goto('/?mode=demo');
  const headers = response!.headers();
  expect(headers['content-security-policy-report-only']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).toBeUndefined();
  expect(headers['permissions-policy']).toContain('camera=()');
  // Report-only never blocks: an external image is reported (so the collector works) but still requested.
  await page.evaluate(() => { const img = document.createElement('img'); img.src = 'https://tienda.invalid/foto.png'; document.body.append(img); });
  const violations = policyViolations.get(page)!;
  await expect.poll(() => violations.length).toBe(1);
  expect(violations[0]).toMatch(/^img-src https:\/\/tienda\.invalid\/foto\.png \(report\) /);
  violations.length = 0;
});

// Tablero con los siete grupos de la demo, en una fecha fija de Costa Rica.
async function openBoard(page: import("@playwright/test").Page) {
  await page.clock.setFixedTime(new Date("2026-11-04T12:00:00-06:00"));
  await page.evaluate(() => localStorage.setItem("papelito-guide-seen", "yes"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mis intercambios", level: 1 })).toBeVisible();
}
// `margin`: aire mínimo (px) entre el borde inferior del control y la barra de navegación (o borde inferior en escritorio).
const aboveNav = async (page: import("@playwright/test").Page, locator: import("@playwright/test").Locator, margin = 0) => {
  const navBox = await page.locator(".paper-navigation").boundingBox();
  const box = (await locator.boundingBox())!;
  if (navBox) return box.y >= 0 && box.y + box.height + margin <= navBox.y;
  const headerBox = await page.locator(".paper-header").boundingBox();
  const headerBottom = headerBox ? headerBox.y + headerBox.height : 0;
  const viewportHeight = page.viewportSize()!.height;
  const clear = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return Boolean(hit && (el === hit || el.contains(hit) || hit.contains(el)));
  });
  return box.y >= headerBottom - 1 && box.y + box.height + margin <= viewportHeight && clear;
};

test("tablero: qué hacer primero, orden por vencimiento y sobre solo con papelito propio", async ({ page }) => {
  await openBoard(page);
  const envelope = page.getByRole("region", { name: "Tu papelito sin abrir" });
  await expect(envelope.getByRole("heading", { name: "Navidad en Familia Carvajal" })).toBeVisible();
  await expect(envelope.getByRole("button", { name: "Abrir mi papelito", exact: true })).toBeVisible();
  const tasks = page.getByRole("region", { name: "Por hacer" }).locator(".paper-task");
  await expect(tasks.first()).toContainText("Revisar sorteo");
  await expect(tasks.first()).toContainText("Fútbol de los jueves");
  await expect(tasks.first()).toContainText("Cierra mañana");
  await expect(tasks.nth(1)).toContainText("Revisar 3 solicitudes");
  await expect(page.locator(".paper-invitation:visible")).toHaveCount(8);
  await expect(page.locator(".paper-invitation:visible").first()).toContainText("Fútbol de los jueves");
  await expect(page.locator(".paper-invitation:visible").filter({ hasText: "Cumpleaños de Sofi" })).toContainText("En preparación");
  await expect(page.locator(".paper-archive summary")).toContainText("Terminados (3)");
  // El tablero no recibe destinatarios: el nombre real solo existe tras abrir.
  await expect(page.locator("#app-content")).not.toContainText("María Eugenia");
  await noOverflow(page);

  await envelope.getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await page.locator(".paper-reveal-closed").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await expect(page.locator(".paper-secret-card")).toBeVisible();
  await page.getByRole("button", { name: "Intercambios", exact: true }).click();
  // Tras abrir Navidad, sigue pendiente el sobre de Brindis de Año Nuevo (sorteado sin abrir).
  const secondEnvelope = page.getByRole("region", { name: "Tu papelito sin abrir" });
  await expect(secondEnvelope.getByRole("heading", { name: "Brindis de Año Nuevo — Vecinos Curridabat" })).toBeVisible();
  await secondEnvelope.getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await page.locator(".paper-reveal-closed").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await expect(page.locator(".paper-secret-card")).toBeVisible();
  await page.getByRole("button", { name: "Intercambios", exact: true }).click();
  await expect(page.getByRole("region", { name: "Tu papelito sin abrir" })).toHaveCount(0);
  await expect(page.locator(".paper-invitation:visible").filter({ hasText: "Navidad en Familia Carvajal" })).toContainText("Papelito abierto");
});

test("tablero: filtro de rol y tareas adicionales", async ({ page }) => {
  await openBoard(page);
  const filters = page.getByRole("group", { name: "Filtrar intercambios" });
  await filters.getByRole("button", { name: "Organizo", exact: true }).click();
  await expect(page.locator(".paper-invitation:visible")).toHaveCount(6);
  await expect(page.locator(".paper-invitation:visible").filter({ hasText: "Navidad en Familia Carvajal" })).toHaveCount(0);
  await filters.getByRole("button", { name: "Me invitaron", exact: true }).click();
  await expect(page.locator(".paper-invitation:visible")).toHaveCount(2);
  await filters.getByRole("button", { name: "Todos", exact: true }).click();
  await expect(page.locator(".paper-invitation:visible")).toHaveCount(8);
});

test("tablero: primera pantalla por tamaño, sin desbordes", async ({ page }, testInfo) => {
  const tasks = () => page.getByRole("region", { name: "Por hacer" }).getByRole("button");
  if (testInfo.project.name === "mobile-320") {
    await page.setViewportSize({ width: 320, height: 640 });
    await openBoard(page);
    expect(await aboveNav(page, page.getByRole("region", { name: "Tu papelito sin abrir" }).getByRole("button", { name: "Abrir mi papelito", exact: true }))).toBe(true);
    expect(await aboveNav(page, page.locator(".paper-invitation:visible").first())).toBe(true);
    await tasks().filter({ hasText: "Ver 4 más" }).click();
    await expect(tasks().filter({ hasText: "Revisar 3 solicitudes" })).toBeVisible();
  } else if (testInfo.project.name === "mobile-390") {
    await openBoard(page);
    expect(await aboveNav(page, tasks().nth(1))).toBe(true);
    expect(await aboveNav(page, page.locator(".paper-invitation:visible").nth(1))).toBe(true);
  } else {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openBoard(page);
    for (let i = 0; i < 6; i++) expect(await aboveNav(page, page.locator(".paper-invitation:visible").nth(i))).toBe(true);
  }
  await noOverflow(page);
  for (const target of await page.locator(".paper-task:visible, .paper-invitation:visible, .paper-button--create:visible").all()) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const small = await page.locator(".paper-dashboard").evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("*")].filter((el) => el.children.length === 0 && el.textContent?.trim() && parseFloat(getComputedStyle(el).fontSize) < 14).map((el) => el.textContent),
  );
  expect(small).toEqual([]);
});

test("tablero: teclado, foco visible y movimiento reducido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBoard(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const open = page.getByRole("region", { name: "Tu papelito sin abrir" }).getByRole("button", { name: "Abrir mi papelito", exact: true });
  // La primera parada es «Ir al contenido»: se ve al enfocarla y salta la cabecera
  // (en escritorio, también sus pestañas de navegación).
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Ir al contenido", exact: true });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  let reached = false;
  for (let i = 0; i < 4 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await open.evaluate((el) => el === document.activeElement);
  }
  expect(reached, "tras «Ir al contenido», la primera tarea se alcanza en 4 tabulaciones o menos").toBe(true);
  const outline = await open.evaluate((el) => { const s = getComputedStyle(el); return { width: parseFloat(s.outlineWidth), style: s.outlineStyle }; });
  expect(outline.width).toBeGreaterThanOrEqual(3);
  expect(outline.style).toBe("solid");
  // La tarjeta se nombra completa para un lector de pantalla y abre con Enter.
  const card = page.locator(".paper-invitation").filter({ hasText: "Las primas de San Ramón" });
  await expect(card).toHaveAttribute("aria-label", /Las primas de San Ramón.*22 de diciembre.*Organizás.*Invitar: falta 1 persona/);
  await card.focus();
  const navBox = await page.locator(".paper-navigation").boundingBox();
  const limit = navBox ? navBox.y : page.viewportSize()!.height;
  expect((await card.boundingBox())!.y + (await card.boundingBox())!.height).toBeLessThanOrEqual(limit);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Las primas de San Ramón", level: 1 })).toBeFocused();
});

test("demo: aprobar una solicitud ficticia no simula una falla de conexión", async ({ page }) => {
  await openBoard(page);
  await page.getByRole("region", { name: "Por hacer" }).getByRole("button").filter({ hasText: "Revisar 3 solicitudes" }).click();
  await page.locator(".stage-card").getByRole("button", { name: "Revisar 3 solicitudes", exact: true }).click();
  await page.getByRole("button", { name: "Aprobar a Sofía C.", exact: true }).click();
  await expect(page.locator(".workshop-error")).toHaveCount(0);
  await expect(page.locator(".workshop-success").filter({ hasText: "de ejemplo" })).toBeVisible();
});

test('enlace personal: el secreto va en el fragmento y nunca en una URL que llegue al servidor', async ({ page }) => {
  const secret = 'ab'.repeat(32);
  const requested: string[] = [];
  const bodies: string[] = [];
  page.on('request', (request) => { requested.push(request.url()); if (request.method() === 'POST') bodies.push(request.postData() ?? ''); });
  const response = await page.goto(`/papelito#${secret}`);
  expect(response!.status()).toBe(200);
  expect(response!.headers()['cache-control']).toContain('no-store');
  expect(response!.headers()['x-robots-tag']).toContain('noindex');
  expect(response!.headers()['referrer-policy']).toBe('no-referrer');
  expect(await response!.text()).not.toContain(secret);
  // Without a database (this suite), an unknown link is simply not available.
  await expect(page.getByRole('heading', { name: 'Enlace no disponible' })).toBeVisible();
  await expect(page).toHaveTitle(/Tu papelito/);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  await expect(page.getByRole('button', { name: 'Abrir mi papelito' })).toHaveCount(0);
  // The browser sent the secret only in the body of the POST that checks the link.
  expect(requested.filter((url) => url.includes(secret))).toEqual([]);
  expect(bodies.some((body) => body.includes(secret))).toBe(true);
  await noOverflow(page);

  // A link that arrived cut, or the bare address, asks for the complete link.
  await page.goto('/papelito#abc');
  await expect(page.getByRole('heading', { name: 'Abrí el enlace completo' })).toBeVisible();
  await page.goto('/papelito');
  await expect(page.getByRole('heading', { name: 'Abrí el enlace completo' })).toBeVisible();
  await noOverflow(page);
});

// ── Recorrido del intercambio: etapa, ideas del grupo, administración y estados ──

/** Unticks every group in a wish form's destinations, from the list in the same form. */
async function untickAll(form: import("@playwright/test").Locator) {
  const toggle = form.getByRole("button", { name: /^Elegir intercambios/ });
  if (await toggle.count()) await toggle.click();
  for (const box of await form.locator(".share-destinations input[type=checkbox]").all()) await box.uncheck();
}

type GroupChange = { status?: string; ideas?: boolean; ideasPublic?: boolean };
/** Changes demo groups before the visit (closed, ideas off or shown to everyone), by name. */
async function changeGroups(page: import("@playwright/test").Page, changes: Record<string, GroupChange>) {
  await page.evaluate(() => {
    try {
      localStorage.removeItem("el_lazo_demo_exchanges_v1");
    } catch {}
  });
  await page.goto("/?mode=demo");
  await page.waitForFunction(() => !!localStorage.getItem("el_lazo_demo_exchanges_v1"));
  await page.evaluate((all) => {
    const key = "el_lazo_demo_exchanges_v1";
    const exchanges = JSON.parse(localStorage.getItem(key) ?? "[]") as Array<{ name: string; status: string; settings?: Record<string, unknown> }>;
    for (const [name, change] of Object.entries(all)) {
      const exchange = exchanges.find((item) => item.name === name);
      if (!exchange) throw new Error(`Intercambio de demostración ausente: ${name}`);
      if (change.status) exchange.status = change.status;
      if (change.ideas !== undefined || change.ideasPublic !== undefined) {
        const base = { level: "a_medida", ideas: true, tastes: true, messages: true, gathering: true, ideasPublic: false, ideasNote: "", revision: 2, ...(exchange.settings ?? {}) };
        exchange.settings = { ...base, level: "a_medida", ...(change.ideas !== undefined ? { ideas: change.ideas } : {}), ...(change.ideasPublic !== undefined ? { ideasPublic: change.ideasPublic } : {}) };
      }
    }
    localStorage.setItem(key, JSON.stringify(exchanges));
  }, changes);
  // The demo reads them when it starts.
  await page.reload();
  await expect(page.getByRole("button", { name: "Crear intercambio", exact: true })).toBeVisible();
}
const OTHER_GROUPS_OFF: Record<string, GroupChange> = {
  "Navidad en Familia Carvajal": { ideas: false },
  "Secret Santa de la Oficina - TecnoCR": { ideas: false },
  "Cumpleaños de Sofi (Intercambio temático)": { ideas: false },
  "Generación 2015 del colegio": { ideas: false },
  "Las primas de San Ramón": { ideas: false },
  "Equipo de Soporte": { ideas: false },
  "Brindis de Año Nuevo — Vecinos Curridabat": { ideas: false },
};
/** Three groups take ideas (one shows them to everyone); three closed/off groups and Navidad are not offered. */
const THREE_GROUPS: Record<string, GroupChange> = {
  "Navidad en Familia Carvajal": { status: "finalizado" },
  "Las primas de San Ramón": { status: "cancelado" },
  "Cumpleaños de Sofi (Intercambio temático)": { ideas: false },
  "Generación 2015 del colegio": { ideas: false },
  "Brindis de Año Nuevo — Vecinos Curridabat": { ideas: false },
};

async function openDemoExchange(page: import("@playwright/test").Page, name: string) {
  // From any view: the board, on the fixed date, then the group by its card.
  await page.clock.setFixedTime(new Date("2026-11-04T12:00:00-06:00"));
  await page.evaluate(() => localStorage.setItem("papelito-guide-seen", "yes"));
  await page.goto("/?mode=demo");
  await expect(page.getByRole("heading", { name: "Mis intercambios", level: 1 })).toBeVisible();
  await page.locator(".paper-invitation").filter({ hasText: name }).first().click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

/** WCAG contrast of an element's text against the first opaque background behind it. */
async function contrastOf(locator: import("@playwright/test").Locator) {
  return locator.evaluate((el) => {
    const parse = (color: string) => {
      const [r, g, b, a = 1] = (color.match(/rgba?\(([^)]+)\)/)?.[1] ?? "0,0,0").split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    let node: Element | null = el;
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    while (node) {
      const color = parse(getComputedStyle(node).backgroundColor);
      if (color.a > 0.5) { bg = color; break; }
      node = node.parentElement;
    }
    const [high, low] = [lum(parse(getComputedStyle(el).color)), lum(bg)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  });
}

async function touchTargets(page: import("@playwright/test").Page, selector: string) {
  for (const target of await page.locator(selector).all()) {
    if (!(await target.isVisible())) continue;
    const box = (await target.boundingBox())!;
    expect(box.height, await target.innerText()).toBeGreaterThanOrEqual(44);
    expect(box.width, await target.innerText()).toBeGreaterThanOrEqual(44);
  }
}

test("intercambio: una acción destacada por etapa lleva al control correcto", async ({ page }, testInfo) => {
  // Participante después del sorteo: abrir su papelito es lo primero.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  const stage = page.locator(".stage-card");
  await expect(stage).toContainText("Papelito disponible");
  await expect(stage.locator(".paper-button")).toHaveCount(1);
  // En la primera pantalla (390 × 844 y escritorio), sin desplazarse.
  if (testInfo.project.name !== "mobile-320")
    expect(await aboveNav(page, stage.getByRole("button", { name: "Abrir mi papelito", exact: true }))).toBe(true);
  const people = page.getByRole("heading", { name: "La gente del intercambio" });
  expect((await stage.boundingBox())!.y).toBeLessThan((await people.boundingBox())!.y);
  await stage.getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await expect(page.locator(".paper-reveal-closed")).toBeVisible();

  // Quien organiza con solicitudes: «Revisar solicitudes» lleva en un toque al botón de aprobar, en Administrar.
  await openDemoExchange(page, "Generación 2015 del colegio");
  await expect(stage).toContainText("Listo para sortear");
  await expect(stage.locator(".paper-button")).toHaveCount(1);
  await stage.getByRole("button", { name: "Revisar 3 solicitudes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Personas e invitaciones", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aprobar a Sofía C.", exact: true })).toBeFocused();
  expect(page.url()).toMatch(/vista=administrar.*seccion=personas/);
  // El gesto de volver del sistema regresa al intercambio.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Generación 2015 del colegio", level: 1 })).toBeVisible();
  // Con gente suficiente, el sorteo sigue a un paso y abre su confirmación con el foco.
  await stage.getByRole("button", { name: "Preparar sorteo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "¿Repartimos los papelitos?" })).toBeFocused();
  await expect(page.locator(".admin-section")).toContainText("3 solicitudes pendientes quedarán fuera");
  // Antes del primer sorteo, la confirmación avisa que no hay restricciones y lleva a agregarlas.
  await expect(page.locator(".draw-check")).toContainText("Sin restricciones: a cualquier persona le puede tocar cualquier otra");
  await expect(page.locator(".admin-section")).toContainText("El sorteo arma un solo círculo con todo el grupo: dos personas nunca se regalan entre sí.");
  await page.getByRole("button", { name: "Agregar restricciones antes de sortear", exact: true }).click();
  await expect(page.locator("#restricciones-sorteo")).toBeFocused();
  await expect(page.locator("#restricciones-sorteo").getByRole("heading", { name: "Quiénes no se pueden tocar" })).toBeInViewport();
  await page.getByRole("button", { name: "Todavía no", exact: true }).click();
  await expect(page.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeFocused();

  // Falta gente: invitar lleva a compartir la invitación.
  await openDemoExchange(page, "Las primas de San Ramón");
  await expect(page.getByRole("heading", { name: "Falta 1 para sortear." })).toBeVisible();
  await stage.getByRole("button", { name: "Invitar personas", exact: true }).click();
  await expect(page.getByRole("button", { name: "Compartir invitación", exact: true })).toBeFocused();

  // Inscripción vencida: «Cambiar el cierre de inscripción» lleva al campo de la fecha en un toque.
  await page.clock.setFixedTime(new Date("2026-12-05T12:00:00-06:00"));
  await page.goto("/?mode=demo");
  await page.locator(".paper-invitation").filter({ hasText: "Las primas de San Ramón" }).first().click();
  await expect(stage).toContainText("Inscripción vencida");
  await stage.getByRole("button", { name: "Cambiar el cierre de inscripción", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Datos del intercambio", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Cierre de inscripciones")).toBeFocused();

  // Listo para sortear: el botón abre la confirmación en «Sorteo» y le da el foco.
  await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
  await expect(stage).toContainText("Listo para sortear");
  await stage.getByRole("button", { name: "Preparar sorteo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "¿Repartimos los papelitos?" })).toBeFocused();
  await page.goBack();
  await touchTargets(page, ".stage-card button");
  await noOverflow(page);
});

test("intercambio: ideas de todo el grupo cerca del resumen y el interruptor a mano para quien organiza", async ({ page }, testInfo) => {
  await openDemoExchange(page, "Equipo de Soporte");
  const ideas = page.getByRole("region", { name: "Ideas de todo el grupo" });
  await expect(ideas).toBeVisible();
  const peopleHeading = page.getByRole("heading", { name: "La gente del intercambio" });
  if (testInfo.project.name.startsWith("mobile")) {
    expect((await ideas.boundingBox())!.y).toBeLessThan((await peopleHeading.boundingBox())!.y);
  } else {
    const ideasBox = (await ideas.boundingBox())!;
    const peopleBox = (await peopleHeading.boundingBox())!;
    expect(ideasBox.x + ideasBox.width).toBeLessThanOrEqual(peopleBox.x);
    const followsInDom = await ideas.evaluate((el) => {
      const heading = document.querySelector("#la-gente-titulo");
      return Boolean(heading && (el.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(followsInDom).toBe(true);
  }
  await ideas.locator("summary").click();
  await expect(ideas.getByRole("heading", { name: "Mónica A." })).toBeVisible();
  await expect(ideas).toContainText("Planta suculenta en maceta de barro");
  await expect(ideas).toContainText("Cuaderno de tapa dura", { useInnerText: true });
  await touchTargets(page, ".group-ideas summary, .group-ideas button");

  // Desde el mismo lugar, quien organiza llega a «¿Quién ve los deseos?» y lo cambia.
  await ideas.getByRole("button", { name: "Cambiar quién ve las ideas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Funciones del intercambio", level: 1 })).toBeVisible();
  const everyone = page.getByRole("radio", { name: /^Todo el grupo/ });
  await expect(everyone).toBeFocused();
  await expect(everyone).toBeChecked();
  await page.getByRole("radio", { name: /^Solo quien regala/ }).check();
  await page.getByRole("button", { name: "Guardar funciones", exact: true }).click();
  await expect(page.locator(".admin-section").getByRole("status")).toContainText("Guardado");
  await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
  await page.getByRole("button", { name: "Volver al intercambio", exact: true }).click();
  const off = page.locator(".group-ideas-off");
  await expect(off).toContainText("cada idea la ve solo quien le regala");
  await off.getByRole("button", { name: "Elegir si todo el grupo ve las ideas", exact: true }).click();
  await expect(everyone).toBeFocused();

  // Sin ideas todavía: se puede agregar la primera ahí mismo.
  await openDemoExchange(page, "Las primas de San Ramón");
  await page.locator(".group-ideas-off").getByRole("button", { name: "Elegir si todo el grupo ve las ideas", exact: true }).click();
  await page.getByRole("radio", { name: /^Todo el grupo/ }).check();
  await page.getByRole("button", { name: "Guardar funciones", exact: true }).click();
  await expect(page.locator(".admin-section").getByRole("status")).toContainText("Guardado");
  await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
  await page.getByRole("button", { name: "Volver al intercambio", exact: true }).click();
  const empty = page.getByRole("region", { name: "Ideas de todo el grupo" });
  await empty.locator("summary").click();
  await expect(empty).toContainText("Todavía nadie compartió ideas en este intercambio.");
  await empty.getByRole("button", { name: "Agregar un deseo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agregar un deseo", level: 1 })).toBeVisible();
  await expect(page.getByText("Para Las primas de San Ramón")).toBeVisible();

  // Quien participa sin la opción activada no ve ni la lista ni el interruptor.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  await expect(page.locator(".group-ideas")).toHaveCount(0);
  await noOverflow(page);
});

test("intercambio: el grupo ve quién ya abrió su papelito, nunca a quién le tocó", async ({ page }) => {
  // Participante, con su propio papelito todavía sin abrir.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  const people = page.getByRole("region", { name: "La gente del intercambio" });
  const stateOf = (alias: string) => people.locator("li").filter({ hasText: alias }).locator(".paper-status");
  await expect(people.locator(".people-paper-summary")).toHaveText("5 de 8 ya abrieron su papelito.");
  await expect(stateOf("Valeria M.")).toHaveText("Papelito sin abrir");
  await expect(stateOf("Tía Maruja")).toHaveText("Abrió su papelito");
  await expect(people.locator(".paper-status")).toHaveCount(8);
  // Al abrir el propio papelito, el estado cambia; la lista nunca dice a quién le tocó.
  await page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await page.locator(".paper-reveal-closed").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await expect(page.locator(".paper-secret-card")).toBeVisible();
  await page.getByRole("button", { name: "Volver al intercambio" }).click();
  await expect(people.locator(".people-paper-summary")).toHaveText("6 de 8 ya abrieron su papelito.");
  await expect(stateOf("Valeria M.")).toHaveText("Abrió su papelito");
  await expect(people).not.toContainText("Le regal");
  // Quien organiza ve lo mismo.
  await openDemoExchange(page, "Equipo de Soporte");
  await expect(page.getByRole("region", { name: "La gente del intercambio" }).locator(".people-paper-summary")).toHaveText("3 de 5 ya abrieron su papelito.");
  // Antes del sorteo no hay estados de papelito.
  await openDemoExchange(page, "Fútbol de los jueves");
  await expect(page.locator(".paper-status, .people-paper-summary")).toHaveCount(0);
  await noOverflow(page);
});

test("administrar: pantalla propia, menú corto, una sección a la vez y el cierre al fondo", async ({ page }, testInfo) => {
  await openDemoExchange(page, "Equipo de Soporte");
  await expect(page.locator(".stage-card")).toContainText("Papelito abierto");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Administrar intercambio", level: 1 })).toBeFocused();
  expect(page.url()).toMatch(/vista=administrar/);
  const menu = page.getByRole("navigation", { name: "Secciones de administración" });
  await expect(menu.getByRole("button")).toHaveText([/^Datos del intercambio/, /^Personas e invitaciones/, /^Sorteo/, /^Funciones del intercambio/, /^Nueva edición/, /^Cerrar o eliminar/]);
  await expect(page.locator(".admin-section")).toHaveCount(0);
  await touchTargets(page, ".admin-menu-item, .admin-topbar button");

  // Con teclado: del título al primer elemento del menú, Enter abre la sección y el foco va a su título.
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("button", { name: /^Datos del intercambio/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Datos del intercambio", level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
  await expect(menu.getByRole("button", { name: /^Datos del intercambio/ })).toBeFocused();

  // Una sola sección visible; en el teléfono ocupa el ancho y el menú se aparta.
  await menu.getByRole("button", { name: /^Sorteo/ }).click();
  await expect(page.getByRole("heading", { name: "Sorteo", level: 1 })).toBeFocused();
  const section = page.locator(".admin-section");
  await expect(section).toHaveCount(1);
  if (testInfo.project.name === "desktop") {
    await expect(menu.getByRole("button", { name: /^Sorteo/ })).toHaveAttribute("aria-current", "page");
  } else {
    await expect(menu).toBeHidden();
    const width = page.viewportSize()!.width;
    expect((await section.boundingBox())!.width).toBeGreaterThanOrEqual(width - 1);
  }

  // Repetir el sorteo con restricciones nuevas, motivo y confirmación.
  await section.getByRole("button", { name: "Preparar nuevo sorteo", exact: true }).click();
  await expect(section.getByRole("heading", { name: "Un nuevo sorteo para todos" })).toBeFocused();
  // Quien organiza sabe a cuántas personas les cambia el papelito (sin saber a quiénes).
  await expect(section.locator(".draw-check")).toContainText("3 personas ya abrieron su papelito: con el nuevo sorteo les puede tocar otra persona.");
  await expect(section.getByRole("heading", { name: "Editar restricciones del nuevo sorteo" })).toBeVisible();
  await section.getByLabel("Persona que regala").selectOption({ label: "Mónica A." });
  await section.getByLabel("No le puede regalar a").selectOption({ label: "Josué B." });
  await section.getByRole("button", { name: "Agregar restricción", exact: true }).click();
  await expect(section.locator(".rule-list")).toContainText("Mónica A. → no Josué B.");
  await expect(section.locator(".rule-list")).toContainText("Josué B. → no Mónica A.");
  await section.getByLabel("Motivo del nuevo sorteo").fill("Se sumó una pareja al grupo");
  await section.getByRole("button", { name: "Confirmar nuevo sorteo", exact: true }).click();
  await expect(section.getByRole("status").filter({ hasText: "de ejemplo" })).toBeVisible();
  await section.getByRole("button", { name: "Todavía no", exact: true }).click();
  await expect(section.getByRole("button", { name: "Preparar nuevo sorteo", exact: true })).toBeFocused();
  await expect(section.locator(".rule-list")).toHaveCount(0);

  // Finalizar, cancelar y eliminar, al fondo; la sección se conserva al recargar y Atrás vuelve al menú.
  await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
  await menu.getByRole("button", { name: /^Cerrar o eliminar/ }).click();
  await expect(section).toContainText("En la demo no se puede finalizar, cancelar, transferir ni eliminar");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cerrar o eliminar", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Administrar intercambio", level: 1 })).toBeVisible();
  await noOverflow(page);
});

test("administrar: restricciones antes del sorteo y quien no organiza no administra", async ({ page }) => {
  await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await page.getByRole("button", { name: /^Sorteo/ }).click();
  const section = page.locator(".admin-section");
  await section.getByLabel("Persona que regala").selectOption({ label: "Marcela V." });
  await section.getByLabel("No le puede regalar a").selectOption({ label: "Felipe R." });
  await section.getByRole("button", { name: "Guardar restricción", exact: true }).click();
  await expect(section.getByRole("status")).toContainText("Restricciones guardadas.");
  // Quedan con el intercambio: al volver a la sección siguen ahí.
  await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
  await page.getByRole("button", { name: /^Sorteo/ }).click();
  await expect(section.locator(".rule-list")).toContainText("Marcela V. → no Felipe R.");
  // En un intercambio ajeno no hay acceso a la administración.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  await expect(page.getByRole("button", { name: "Administrar intercambio", exact: true })).toHaveCount(0);
  await page.goto("/?mode=demo&vista=administrar&intercambio=exc-navidad-2026");
  await expect(page.getByText("Solo quien organiza «Navidad en Familia Carvajal» puede administrarlo.")).toBeVisible();
});

test("estados: esqueleto solo en la primera carga, error junto al control y confirmación tras guardar", async ({ page }) => {
  // El HTML del servidor trae el esqueleto con texto para lectores; al cargar, desaparece.
  const html = await (await page.request.get("/?mode=demo")).text();
  expect(html).toContain("paper-skeleton");
  expect(html).toContain("Cargando la demostración…");
  await expect(page.locator(".paper-skeleton")).toHaveCount(0);

  await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await page.getByRole("button", { name: /^Datos del intercambio/ }).click();
  const admin = page.locator(".admin-section");
  const details = admin.locator(".exchange-details-editor");
  await details.getByRole("textbox", { name: "Descripción (opcional)" }).fill("Texto que no se pierde");
  await details.getByLabel("Fecha de entrega o reunión").fill("2099-12-26");
  await details.getByLabel("Cierre de inscripciones").fill("2099-12-27");
  await details.getByRole("button", { name: "Guardar datos del intercambio" }).click();
  // El error aparece junto al formulario, no arriba, y lo escrito se conserva.
  await expect(details.getByRole("alert")).toContainText("La inscripción debe cerrar antes");
  await expect(page.locator(".stage-card .workshop-error")).toHaveCount(0);
  await expect(details.getByRole("textbox", { name: "Descripción (opcional)" })).toHaveValue("Texto que no se pierde");
  await expect(details.getByRole("status")).toHaveCount(0);

  // Movimiento permitido: un pulso breve acompaña la confirmación.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await details.getByLabel("Cierre de inscripciones").fill("2099-12-20");
  await details.getByRole("button", { name: "Guardar datos del intercambio" }).click();
  await expect(details.getByRole("status")).toHaveText("Datos del intercambio guardados.");
  expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "saved-pulse").length)).toBeGreaterThan(0);

  // Movimiento reducido del sistema: la misma confirmación, sin animación.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await admin.getByRole("button", { name: "Navidad", exact: true }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Tema actualizado." })).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  // Preferencia de Papelito «menos movimiento», aunque el sistema permita movimiento.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => localStorage.setItem("papelito-accessibility", JSON.stringify({ motion: true })));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Datos del intercambio", level: 1 })).toBeVisible();
  await admin.getByRole("button", { name: "Amistad y Compañerismo" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Tema actualizado." })).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "saved-pulse").length)).toBe(0);
});

test("accesibilidad: contraste por tema, texto grande, alto contraste y teclado en la etapa", async ({ page }) => {
  const groups = [
    ["Navidad en Familia Carvajal", "navidad"],
    ["Secret Santa de la Oficina - TecnoCR", "amistad"],
    ["Cumpleaños de Sofi (Intercambio temático)", "cumpleanos"],
    ["Equipo de Soporte", "general"],
  ] as const;
  for (const contrast of [false, true]) {
    await page.evaluate((on) => localStorage.setItem("papelito-accessibility", JSON.stringify({ contrast: on, large: on })), contrast);
    for (const [name, theme] of groups) {
      await openDemoExchange(page, name);
      await expect(page.locator(`.occasion-${theme}`).first()).toBeVisible();
      for (const selector of [".stage-stamp", ".stage-card h2", ".stage-detail", ".stage-card .paper-button", ".stage-card .paper-text-button"]) {
        for (const element of await page.locator(selector).all())
          expect(await contrastOf(element), `${theme} ${selector} ${contrast ? "alto contraste" : ""}`).toBeGreaterThanOrEqual(4.5);
      }
      await noOverflow(page);
    }
  }
  await touchTargets(page, ".stage-card button");

  // Teclado: desde el título, la acción destacada está a pocas tabulaciones y con foco visible.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  const action = page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true });
  let reached = false;
  for (let i = 0; i < 4 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await action.evaluate((el) => el === document.activeElement);
  }
  expect(reached, "la acción destacada se alcanza en 4 tabulaciones o menos").toBe(true);
  const outline = await action.evaluate((el) => { const s = getComputedStyle(el); return { width: parseFloat(s.outlineWidth), style: s.outlineStyle }; });
  expect(outline.width).toBeGreaterThanOrEqual(3);
  expect(outline.style).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(page.locator(".paper-reveal-closed")).toBeVisible();
});

test("404: tarjeta con el sobre, dos salidas y estado HTTP, aparte de invitación, acceso y enlace personal", async ({ page }) => {
  const response = await page.goto("/una-ruta-inventada-para-probar");
  expect(response!.status()).toBe(404);
  await expect(page).toHaveTitle(/Página no encontrada/);
  await expect(page.getByRole("heading", { name: "No encontramos esta página", level: 1 })).toBeVisible();
  await expect(page.locator(".not-found-envelope")).toBeVisible();
  await expect(page.getByText("Si te llegó una invitación")).toBeVisible();
  const home = page.getByRole("link", { name: "Volver al inicio", exact: true });
  const help = page.getByRole("link", { name: "Ir a Ayuda", exact: true });
  for (const link of [home, help]) {
    const box = (await link.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  for (const text of [page.locator(".not-found-card h1"), page.locator(".not-found-card p").first(), page.locator(".not-found-invite"), home, help])
    expect(await contrastOf(text)).toBeGreaterThanOrEqual(4.5);
  await noOverflow(page);
  await help.click();
  await expect(page).toHaveURL(/\/ayuda$/);

  // Una invitación inválida tiene su propio aviso, no la página 404.
  const invite = await page.goto("/unirse/token-inventado-para-probar");
  expect(invite!.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Invitación no disponible" })).toBeVisible();
  await expect(page.locator(".not-found-card")).toHaveCount(0);
  // La portada con el acceso y el enlace personal tampoco son una 404.
  const login = await page.goto("/");
  expect(login!.status()).toBe(200);
  await expect(page.locator(".paper-access, .paper-welcome").first()).toBeVisible();
  await expect(page.locator(".not-found-card")).toHaveCount(0);
  await page.goto("/papelito");
  await expect(page.getByRole("heading", { name: "Abrí el enlace completo" })).toBeVisible();
  await expect(page.locator(".not-found-card")).toHaveCount(0);
});

test("metadatos: vista previa de la portada, canónica, sitemap y robots sin datos privados", async ({ page }) => {
  await page.goto("/");
  const meta = (key: string) => page.locator(`meta[property="${key}"], meta[name="${key}"]`).first().getAttribute("content");
  expect(await meta("og:title")).toBe("Papelito — Un pequeño gran secreto");
  expect(await meta("og:description")).toContain("amigo secreto");
  expect(await meta("og:locale")).toBe("es_CR");
  expect(new URL((await meta("og:image"))!).pathname).toBe("/og-image.png");
  expect(await meta("twitter:card")).toBe("summary_large_image");
  expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).pathname).toBe("/");
  const image = await page.request.get("/og-image.png");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");

  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
  expect(locations.map((url) => url.pathname).sort()).toEqual(["/", "/almacenamiento", "/ayuda", "/privacidad", "/terminos"]);
  expect(locations.every((url) => !url.search && !url.hash)).toBe(true);

  const robots = await (await page.request.get("/robots.txt")).text();
  for (const path of ["/api/", "/auth/", "/unirse/", "/papelito", "/demo"]) expect(robots).toContain(`Disallow: ${path}`);
  expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);

  // Enlaces privados: la misma vista previa para todos, fuera de buscadores y sin el token.
  const token = `tok${Date.now()}abc`;
  await page.goto(`/unirse/${token}`);
  expect(await meta("og:title")).toBe("Invitación a un intercambio — Papelito");
  expect(await meta("robots")).toContain("noindex");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  // What a link preview reads (title, meta and link tags) never carries the token.
  const preview = await page.locator("head").evaluate((head) => [...head.querySelectorAll("title, meta, link")].map((el) => el.outerHTML).join("\n"));
  expect(preview).toContain("og:title");
  expect(preview).not.toContain(token);
  await page.goto("/papelito");
  expect(await meta("og:title")).toBe("Tu papelito");
  expect(await meta("robots")).toContain("noindex");
  // El HTML que envía el servidor para la demo no trae nombres, deseos ni asignaciones.
  const demoHtml = await (await page.request.get("/?mode=demo")).text();
  for (const privateText of ["María Eugenia", "Tía Maruja", "Delantal de cocina"]) expect(demoHtml).not.toContain(privateText);

  // Páginas públicas enlazadas desde la portada, con su canónica y regreso al inicio.
  for (const [name, path] of [["Privacidad", "/privacidad"], ["Ayuda", "/ayuda"], ["Términos", "/terminos"], ["Cookies y almacenamiento", "/almacenamiento"]] as const) {
    await page.goto("/");
    await page.getByRole("link", { name, exact: true }).first().click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).pathname).toBe(path);
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    await noOverflow(page);
  }
});

test("encuesta abierta: la etapa lleva a cerrarla y el sorteo vuelve al cerrarla o apagar la reunión", async ({ page }) => {
  const stage = page.locator(".stage-card");
  const poll = page.locator(".budget-sheet");
  const openPoll = async () => {
    await poll.locator("summary").click();
    await poll.getByRole("button", { name: "Abrir encuesta", exact: true }).click();
    await expect(poll.getByRole("combobox", { name: "Presupuesto que se aplicará" })).toBeVisible();
  };

  // Con solicitudes pendientes: la encuesta primero y la revisión sigue a mano.
  await openDemoExchange(page, "Generación 2015 del colegio");
  await openPoll();
  await expect(stage).toContainText("Encuesta abierta");
  await expect(stage.getByRole("button", { name: "Ir a la encuesta", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Preparar sorteo", exact: true })).toHaveCount(0);
  await stage.getByRole("button", { name: "Revisar 3 solicitudes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Aprobar a Sofía C.", exact: true })).toBeFocused();

  // Grupo completo sin solicitudes: «Ya pueden sortear» hasta que se abre la encuesta.
  await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
  await expect(stage.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeVisible();
  await openPoll();
  await expect(page.getByRole("heading", { name: "Falta cerrar la encuesta de presupuesto." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ya pueden sortear." })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preparar sorteo", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Confirmar sorteo", exact: true })).toHaveCount(0);
  // La acción lleva directo al monto de la encuesta, aunque la sección esté cerrada.
  await poll.locator("summary").click();
  await stage.getByRole("button", { name: "Ir a la encuesta", exact: true }).click();
  await expect(poll.getByRole("combobox", { name: "Presupuesto que se aplicará" })).toBeFocused();
  // Al volver al intercambio sigue bloqueado.
  await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
  await expect(stage).toContainText("Encuesta abierta");

  // En «Administrar › Sorteo» tampoco se ofrece: lleva a la encuesta, en el intercambio.
  const section = page.locator(".admin-section");
  await stage.getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await page.getByRole("button", { name: /^Sorteo/ }).click();
  await expect(section).toContainText("Falta cerrar la encuesta de presupuesto.");
  await expect(section.getByRole("button", { name: "Preparar sorteo", exact: true })).toHaveCount(0);
  await section.getByRole("button", { name: "Ir a la encuesta", exact: true }).click();
  await expect(poll.getByRole("combobox", { name: "Presupuesto que se aplicará" })).toBeFocused();

  // Apagar «Encuesta de presupuesto y asistencia» en «Funciones» vuelve a ofrecer el sorteo.
  const gathering = section.getByRole("checkbox", { name: /Encuesta de presupuesto y asistencia/ });
  const toFunctions = async () => {
    await stage.getByRole("button", { name: "Administrar intercambio", exact: true }).click();
    await page.getByRole("button", { name: /^Funciones del intercambio/ }).click();
  };
  const backToExchange = async () => {
    await page.getByRole("button", { name: "Volver al menú", exact: true }).click();
    await page.getByRole("button", { name: "Volver al intercambio", exact: true }).click();
  };
  await toFunctions();
  await section.getByLabel("A medida").check();
  await gathering.uncheck();
  await section.getByRole("button", { name: "Guardar funciones", exact: true }).click();
  await expect(section.getByRole("status")).toContainText("Guardado");
  await backToExchange();
  await expect(stage).toContainText("Listo para sortear");
  await expect(stage.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeVisible();
  await expect(poll).toHaveCount(0);

  // Encenderla de nuevo: la encuesta abierta vuelve a bloquear; cerrarla devuelve el sorteo.
  await toFunctions();
  await gathering.check();
  await section.getByRole("button", { name: "Guardar funciones", exact: true }).click();
  await expect(section.getByRole("status")).toContainText("Guardado");
  await backToExchange();
  await expect(stage).toContainText("Encuesta abierta");
  await stage.getByRole("button", { name: "Ir a la encuesta", exact: true }).click();
  await poll.getByRole("combobox", { name: "Presupuesto que se aplicará" }).selectOption("10000");
  await poll.getByRole("button", { name: "Cerrar encuesta", exact: true }).click();
  await poll.getByRole("button", { name: "Confirmar presupuesto", exact: true }).click();
  await expect(poll.getByRole("status")).toContainText("Presupuesto acordado:");
  await expect(stage).toContainText("Listo para sortear");
  await stage.getByRole("button", { name: "Preparar sorteo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "¿Repartimos los papelitos?" })).toBeFocused();
  await noOverflow(page);
});

test.describe("ideas del grupo con lectura controlada", () => {
  // Sin service worker, cada lectura de la demo pasa por la red que controla la prueba.
  test.use({ serviceWorkers: "block" });

  test("ideas del grupo: consulta nueva al reabrir, sin lista anterior ni respuestas tardías", async ({ page }) => {
    const source = JSON.parse(fs.readFileSync("public/demo-data/ideas-del-grupo.json", "utf8"));
    type Person = { alias: string; ideas: Array<{ id: string }> };
    // Mónica retiró la planta suculenta de este intercambio.
    const withdrawn = { "exc-soporte-2026": (source["exc-soporte-2026"] as Person[]).map((p) => ({ ...p, ideas: p.ideas.filter((i) => i.id !== "gi-1") })) };
    type Reply = { status?: number; body?: unknown; abort?: boolean; hold?: Promise<void> };
    const replies: Reply[] = [];
    let reads = 0;
    await page.route("**/demo-data/ideas-del-grupo.json", async (route) => {
      reads++;
      const reply: Reply = replies.shift() ?? { body: source };
      if (reply.hold) await reply.hold;
      if (reply.abort) return route.abort("failed");
      await route.fulfill({ status: reply.status ?? 200, contentType: "application/json", body: JSON.stringify(reply.body ?? {}) });
    });
    const held = () => { let release!: () => void; const hold = new Promise<void>((resolve) => { release = resolve; }); return { hold, release }; };

    await openDemoExchange(page, "Equipo de Soporte");
    const ideas = page.getByRole("region", { name: "Ideas de todo el grupo" });
    const summary = ideas.locator("summary");
    const plant = ideas.getByText("Planta suculenta en maceta de barro");
    const chocolate = ideas.getByText("Chocolate oscuro de cacao costarricense");
    const reopen = async () => { await summary.click(); await summary.click(); };

    await summary.click();
    await expect(plant).toBeVisible();
    expect(reads).toBe(1);

    // Reabrir consulta de nuevo y oculta la lista anterior mientras espera; lo retirado ya no aparece.
    const slow = held();
    replies.push({ body: withdrawn, hold: slow.hold });
    await reopen();
    await expect(ideas.locator(".paper-skeleton")).toBeVisible();
    await expect(ideas.locator(".group-ideas-person")).toHaveCount(0);
    slow.release();
    await expect(chocolate).toBeVisible();
    await expect(plant).toHaveCount(0);
    expect(reads).toBe(2);

    // Una respuesta tardía de una consulta anterior se descarta.
    const late = held();
    replies.push({ body: source, hold: late.hold }, { body: withdrawn });
    await reopen();
    await reopen();
    await expect(chocolate).toBeVisible();
    await expect.poll(() => reads).toBe(4);
    late.release();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expect(plant).toHaveCount(0);
    await expect(chocolate).toBeVisible();

    // Si la consulta falla, no vuelve la lista anterior; «Volver a intentar» consulta otra vez.
    replies.push({ abort: true });
    await reopen();
    await expect(ideas.getByRole("alert")).toContainText("No pudimos cargar las ideas del grupo");
    await expect(ideas.locator(".group-ideas-person")).toHaveCount(0);
    await ideas.getByRole("button", { name: "Volver a intentar", exact: true }).click();
    await expect(plant).toBeVisible();

    // Si el acceso cambió, tampoco.
    replies.push({ status: 403 });
    await reopen();
    await expect(ideas.getByRole("status")).toContainText("no está disponible para tu cuenta");
    await expect(ideas.locator(".group-ideas-person")).toHaveCount(0);
    await expect(ideas.getByRole("button", { name: "Volver a intentar", exact: true })).toHaveCount(0);
    // Los accesos a la configuración y la nota de la demo siguen ahí.
    await expect(ideas.getByRole("button", { name: "Cambiar quién ve las ideas", exact: true })).toBeVisible();
    expect(reads).toBe(7);
  });
});

test.describe("encuesta con lectura controlada", () => {
  // Sin service worker, la lectura de la encuesta de la demo pasa por la red que controla la prueba.
  test.use({ serviceWorkers: "block" });

  test("encuesta: mientras se consulta o si falla, la etapa no ofrece el sorteo y deja reintentar", async ({ page }) => {
    type Reply = { abort?: boolean; status?: number; hold?: Promise<void> };
    const replies: Reply[] = [];
    let reads = 0;
    await page.route("**/demo-data/encuestas.json", async (route) => {
      reads++;
      const reply: Reply = replies.shift() ?? {};
      if (reply.hold) await reply.hold;
      if (reply.abort) return route.abort("failed");
      await route.fulfill({ status: reply.status ?? 200, contentType: "application/json", body: "{}" });
    });
    const held = () => { let release!: () => void; const hold = new Promise<void>((resolve) => { release = resolve; }); return { hold, release }; };
    const stage = page.locator(".stage-card");
    const drawOffered = page.getByRole("button", { name: "Preparar sorteo", exact: true });

    // Respuesta demorada: «Revisando…», nunca «Listo para sortear» ni el botón del sorteo.
    const slow = held();
    replies.push({ hold: slow.hold });
    await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
    await expect(page.getByRole("heading", { name: "Revisando la encuesta de presupuesto…" })).toBeVisible();
    await expect(stage).toHaveAttribute("aria-busy", "true");
    await expect(stage).not.toContainText("Listo para sortear");
    await expect(page.getByRole("heading", { name: "Ya pueden sortear." })).toHaveCount(0);
    await expect(drawOffered).toHaveCount(0);
    slow.release();
    await expect(stage).toContainText("Listo para sortear");
    await expect(stage.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeVisible();

    // Lectura fallida: lo dice, no ofrece el sorteo y permite reintentar.
    replies.push({ abort: true });
    await openDemoExchange(page, "Secret Santa de la Oficina - TecnoCR");
    await expect(page.getByRole("heading", { name: "No pudimos revisar la encuesta de presupuesto." })).toBeVisible();
    await expect(stage).toContainText("Sin confirmar");
    await expect(drawOffered).toHaveCount(0);
    await expect(page.locator(".budget-sheet").getByRole("alert")).toContainText("No pudimos revisar la encuesta de presupuesto");
    const retrying = held();
    replies.push({ hold: retrying.hold });
    await stage.getByRole("button", { name: "Volver a intentar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Revisando la encuesta de presupuesto…" })).toBeVisible();
    await expect(drawOffered).toHaveCount(0);
    retrying.release();
    await expect(stage).toContainText("Listo para sortear");
    await expect(stage.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeVisible();

    // Error del servidor con solicitudes pendientes: reintentar primero y la revisión sigue a mano.
    replies.push({ status: 503 });
    await openDemoExchange(page, "Generación 2015 del colegio");
    await expect(page.getByRole("heading", { name: "No pudimos revisar la encuesta de presupuesto." })).toBeVisible();
    await expect(drawOffered).toHaveCount(0);
    await expect(stage.getByRole("button", { name: "Revisar 3 solicitudes", exact: true })).toBeVisible();
    // El reintento desde la sección de la encuesta también funciona.
    await page.locator(".budget-sheet").getByRole("button", { name: "Volver a intentar", exact: true }).click();
    await expect(stage).toContainText("Listo para sortear");
    await expect(stage.getByRole("button", { name: "Revisar 3 solicitudes", exact: true })).toBeVisible();
    await expect(stage.getByRole("button", { name: "Preparar sorteo", exact: true })).toBeVisible();
    expect(reads).toBe(5);
  });
});

test.describe("agregar un deseo con conexión controlada", () => {
  // Sin service worker, cada paso de la demo (guardar, compartir, foto) pasa por la red que controla la prueba.
  test.use({ serviceWorkers: "block" });
  const group = "Fútbol de los jueves";
  type Reply = { abort?: boolean; hold?: Promise<void> };

  async function control(page: import("@playwright/test").Page) {
    const replies: Reply[] = [];
    const state = { calls: 0 };
    await page.route("**/demo-data/conexion.json", async (route) => {
      state.calls++;
      const reply = replies.shift() ?? {};
      if (reply.hold) await reply.hold;
      if (reply.abort) return route.abort("failed");
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    return { replies, state };
  }
  // By default only this group takes ideas: the short path with a single group.
  async function openAddWish(page: import("@playwright/test").Page, changes: Record<string, GroupChange> = OTHER_GROUPS_OFF) {
    await changeGroups(page, changes);
    await openDemoExchange(page, group);
    const entry = page.getByRole("button", { name: "Agregar un deseo", exact: true });
    await expect(entry).toHaveCount(1);
    await entry.click();
    await expect(page.getByRole("heading", { name: "Agregar un deseo", level: 1 })).toBeVisible();
    await expect(page.locator(".wish-for")).toHaveText(`Para ${group}`);
    expect(page.url()).toMatch(/vista=agregar-deseo/);
  }
  async function cardsTitled(page: import("@playwright/test").Page, title: string) {
    await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
    return page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  }

  test("desde el intercambio: solo el nombre, «Guardar y compartir», confirmación y vuelta al grupo", async ({ page }) => {
    const { state } = await control(page);
    await openAddWish(page);
    // Los detalles opcionales esperan cerrados.
    for (const label of ["Enlace al regalo", "Precio aproximado", "Foto del regalo", "Descripción"])
      await expect(page.getByLabel(label, { exact: true })).toHaveCount(0);
    // Un solo intercambio disponible: dice cuál, marcado, y el camino sigue corto.
    await expect(page.getByRole("checkbox", { name: `Compartir en ${group}`, exact: true })).toBeChecked();
    await expect(page.locator(".share-destinations")).toContainText("La ve quien te regala.");
    await expect(page.getByRole("button", { name: /^Elegir intercambios/ })).toHaveCount(0);
    // Sin nombre no se envía nada y el error queda en el campo.
    const name = page.getByLabel("¿Qué te gustaría recibir?", { exact: true });
    await page.getByRole("button", { name: "Guardar y compartir", exact: true }).click();
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".field-error")).toHaveText(/Escribí qué te gustaría recibir/);
    expect(state.calls).toBe(0);
    // Con teclado: escribir y Enter; el destino ya es este intercambio.
    await name.fill("Taza pintada a mano");
    await name.press("Enter");
    const done = page.getByRole("heading", { name: `Listo: tu deseo quedó en ${group}.` });
    await expect(done).toBeFocused();
    await expect(page.locator(".wish-result")).toContainText(`«Taza pintada a mano» se compartió en ${group}.`);
    expect(state.calls).toBe(2);
    await noOverflow(page);
    await page.locator(".wish-result").getByRole("button", { name: `Volver a ${group}`, exact: true }).click();
    await expect(page.getByRole("heading", { name: group, level: 1 })).toBeVisible();
    await expect(page.locator(".wish-entry")).toContainText("Compartiste 1 idea acá.");
    const card = await cardsTitled(page, "Taza pintada a mano");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".wish-share-chip")).toContainText(group);
  });

  test("doble toque y reintentos: un solo deseo, y si falla compartir se reintenta solo ese paso", async ({ page }) => {
    const { replies, state } = await control(page);
    await openAddWish(page);
    const name = page.getByLabel("¿Qué te gustaría recibir?", { exact: true });
    const save = page.getByRole("button", { name: "Guardar y compartir", exact: true });

    // Doble toque mientras se guarda: una sola idea.
    let release!: () => void;
    replies.push({ hold: new Promise<void>((resolve) => { release = resolve; }) });
    await name.fill("Balón firmado");
    await save.dblclick();
    await expect(page.getByRole("button", { name: "Guardando…" })).toBeDisabled();
    release();
    await expect(page.getByRole("heading", { name: `Listo: tu deseo quedó en ${group}.` })).toBeFocused();
    expect(state.calls).toBe(2);

    // Falla guardar: conserva lo escrito y el reintento crea una sola idea.
    await page.getByRole("button", { name: "Agregar otro deseo", exact: true }).click();
    await expect(name).toBeFocused();
    replies.push({ abort: true });
    await name.fill("Termo con el escudo");
    await save.click();
    await expect(page.locator(".workshop-error")).toContainText("Conservamos lo que escribiste.");
    await expect(name).toHaveValue("Termo con el escudo");
    await save.click();
    await expect(page.getByRole("heading", { name: `Listo: tu deseo quedó en ${group}.` })).toBeFocused();
    expect(state.calls).toBe(5);

    // Se guarda pero falla compartir: lo explica y reintenta solo compartir.
    await page.getByRole("button", { name: "Agregar otro deseo", exact: true }).click();
    replies.push({}, { abort: true });
    await name.fill("Medias de colores");
    await save.click();
    const pendingShare = page.getByRole("heading", { name: "Guardamos tu deseo, pero falta compartirlo." });
    await expect(pendingShare).toBeFocused();
    await expect(page.getByRole("alert").filter({ hasText: "ya está en Mis deseos" })).toContainText(`${group}: No pudimos confirmar el cambio`);
    expect(state.calls).toBe(7);
    await page.getByRole("button", { name: `Reintentar en ${group}`, exact: true }).click();
    await expect(page.getByRole("heading", { name: `Listo: tu deseo quedó en ${group}.` })).toBeFocused();
    expect(state.calls).toBe(8);

    for (const title of ["Balón firmado", "Termo con el escudo", "Medias de colores"]) {
      const card = await cardsTitled(page, title);
      await expect(card, title).toHaveCount(1);
      await expect(card.locator(".wish-share-chip"), title).toContainText(group);
    }
  });

  test("detalles opcionales: enlace, precio, foto y descripción; si falla la foto se reintenta solo la foto", async ({ page }) => {
    const { replies, state } = await control(page);
    await openAddWish(page);
    await page.getByLabel("¿Qué te gustaría recibir?", { exact: true }).fill("Guantes de portero");
    await page.getByRole("button", { name: "Agregar enlace", exact: true }).click();
    const link = page.getByLabel("Enlace al regalo", { exact: true });
    await expect(link).toBeFocused();
    await link.fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Guardar y compartir", exact: true }).click();
    await expect(link).toBeFocused();
    await expect(page.locator(".field-error")).toContainText("https://");
    expect(state.calls).toBe(0);
    await link.fill("https://example.com/guantes");
    await page.getByRole("button", { name: "Agregar precio", exact: true }).click();
    await expect(page.getByLabel("Precio aproximado", { exact: true })).toBeFocused();
    await page.getByLabel("Precio aproximado", { exact: true }).fill("12500");
    await page.getByRole("button", { name: "Agregar descripción", exact: true }).click();
    await page.getByLabel("Descripción", { exact: true }).fill("Talla 9, con agarre.");
    await page.getByRole("button", { name: "Agregar foto", exact: true }).click();
    const photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#7043a2" } }).png().toBuffer();
    await page.getByLabel("Foto del regalo", { exact: true }).setInputFiles({ name: "guantes.png", mimeType: "image/png", buffer: photo });
    await expect(page.locator(".wish-extras")).toHaveCount(0);
    // Guarda y comparte; la foto falla una vez.
    replies.push({}, {}, { abort: true });
    await page.getByRole("button", { name: "Guardar y compartir", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Tu deseo quedó compartido, pero sin la foto." })).toBeFocused();
    expect(state.calls).toBe(3);
    await page.getByRole("button", { name: "Reintentar la foto", exact: true }).click();
    await expect(page.getByRole("heading", { name: `Listo: tu deseo quedó en ${group}.` })).toBeFocused();
    await expect(page.locator(".wish-result")).toContainText("con su foto");
    expect(state.calls).toBe(4);
    // «Ver Mis deseos» desde la confirmación: la foto ya está, sin subirla otra vez ni recargar.
    await page.locator(".wish-result").getByRole("button", { name: "Ver Mis deseos", exact: true }).click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Guantes de portero", exact: true }) });
    await expect(card).toHaveCount(1);
    await expect(card.getByLabel("Cambiar foto del regalo", { exact: true })).toBeAttached();
    await expect(card.getByLabel("Agregar foto del regalo", { exact: true })).toHaveCount(0);
    expect(state.calls).toBe(4);
    await expect(card).toContainText("Talla 9, con agarre.");
    await expect(card).toContainText(/12\s?500/);
    await expect(card.getByRole("link", { name: /Ver regalo/ })).toHaveAttribute("href", "https://example.com/guantes");
    await expect(card.getByRole("img", { name: "Referencia visual del regalo" })).toBeVisible();
    await expect(card.locator(".wish-share-chip")).toContainText(group);
  });

  test("varios intercambios: marcados de entrada, uno se quita en el mismo formulario y se guarda en todos con un toque", async ({ page }, testInfo) => {
    const phone = testInfo.project.name !== "desktop";
    const { state } = await control(page);
    await openAddWish(page, THREE_GROUPS);
    const form = page.locator(".add-wish-sheet form");
    // El aviso, antes del botón: cuántos y que se pueden quitar ahí mismo; quién ve las ideas donde es todo el grupo.
    await expect(form.locator(".share-summary")).toHaveText("Se compartirá en tus 3 intercambios disponibles. Podés quitar los que querás aquí.");
    await expect(form.locator(".share-public")).toHaveText("En Equipo de Soporte la ve todo el grupo.");
    const save = form.getByRole("button", { name: "Guardar y compartir en 3 intercambios", exact: true });
    // En el teléfono, escribir y guardar caben en el primer pantallazo, sin abrir la lista.
    if (phone) expect(await aboveNav(page, save), "el botón de guardado en el primer pantallazo").toBe(true);
    await noOverflow(page);
    // La lista, en el mismo formulario: este intercambio primero; los cerrados o sin ideas no aparecen.
    const toggle = form.getByRole("button", { name: "Elegir intercambios · 3 de 3", exact: true });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const boxes = form.getByRole("checkbox");
    await expect(boxes).toHaveCount(3);
    await expect(boxes.first()).toHaveAccessibleName(group);
    for (const name of [group, "Secret Santa de la Oficina - TecnoCR", "Equipo de Soporte"]) await expect(form.getByRole("checkbox", { name, exact: true })).toBeChecked();
    for (const name of ["Navidad en Familia Carvajal", "Las primas de San Ramón", "Cumpleaños de Sofi (Intercambio temático)", "Generación 2015 del colegio"])
      await expect(form.getByRole("checkbox", { name, exact: true })).toHaveCount(0);
    await expect(form.getByRole("checkbox", { name: "Equipo de Soporte", exact: true })).toHaveAccessibleDescription("Todo el grupo ve las ideas");
    // Quitar uno: el aviso y el botón lo reflejan, sin cambiar de vista.
    await form.getByRole("checkbox", { name: "Secret Santa de la Oficina - TecnoCR", exact: true }).uncheck();
    await expect(form.locator(".share-summary")).toHaveText("Se compartirá en 2 de tus 3 intercambios disponibles. Podés cambiarlos aquí.");
    await expect(form.getByRole("button", { name: "Ocultar intercambios · 2 de 3", exact: true })).toBeVisible();
    expect(page.url()).toMatch(/vista=agregar-deseo/);
    // Escribir el título y un solo toque.
    await page.getByLabel("¿Qué te gustaría recibir?", { exact: true }).fill("Botella para el agua");
    await form.getByRole("button", { name: "Guardar y compartir en 2 intercambios", exact: true }).click();
    const done = page.getByRole("heading", { name: "Listo: tu deseo quedó en 2 intercambios." });
    await expect(done).toBeFocused();
    await expect(page.locator(".wish-result")).toContainText(`«Botella para el agua» se compartió en ${group} y Equipo de Soporte.`);
    expect(state.calls).toBe(3); // guardar una vez y compartir en cada uno de los 2
    // Un solo deseo, compartido donde quedó marcado.
    await page.locator(".wish-result").getByRole("button", { name: "Ver Mis deseos", exact: true }).click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Botella para el agua", exact: true }) });
    await expect(card).toHaveCount(1);
    await expect(card.locator(".wish-share-chip")).toHaveText([new RegExp(`^${group}`), /^Equipo de Soporte/]);
  });

  test("Mis deseos: si falla un destino, dice cuáles quedaron y reintenta solo el pendiente", async ({ page }, testInfo) => {
    const phone = testInfo.project.name !== "desktop";
    const { replies, state } = await control(page);
    await changeGroups(page, THREE_GROUPS);
    await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
    const composer = page.locator(".wish-composer");
    await expect(composer.locator(".share-summary")).toHaveText("Se compartirá en tus 3 intercambios disponibles. Podés quitar los que querás aquí.");
    const save = composer.getByRole("button", { name: "Guardar y compartir en 3 intercambios", exact: true });
    if (phone) expect(await aboveNav(page, save), "el botón de guardado en el primer pantallazo").toBe(true);
    await composer.getByLabel("Idea de regalo", { exact: true }).fill("Audífonos inalámbricos");
    // Guardar va bien; compartir falla solo en el segundo intercambio (en orden: Secret Santa, Fútbol, Soporte).
    replies.push({}, {}, { abort: true }, {});
    await save.click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Audífonos inalámbricos", exact: true }) });
    await expect(page.locator(".wish-pool .workshop-success")).toHaveText(
      `Idea guardada y compartida en Secret Santa de la Oficina - TecnoCR y Equipo de Soporte. Falta compartirla en ${group}.`,
    );
    await expect(card.getByRole("alert")).toContainText(`No pudimos compartirla en ${group}`);
    await expect(card.locator(".wish-share-chip")).toHaveCount(2);
    expect(state.calls).toBe(4);
    const retry = card.getByRole("button", { name: `Reintentar en ${group}`, exact: true });
    await expect(retry).toBeFocused();
    await retry.click();
    await expect(card.getByRole("status")).toHaveText(`Compartida en ${group}.`);
    expect(state.calls).toBe(5); // solo el pendiente: ni otra idea ni otro envío a los demás
    await expect(card.locator(".wish-share-chip")).toHaveCount(3);
    await expect(page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Audífonos inalámbricos", exact: true }) })).toHaveCount(1);
    // La idea siguiente vuelve a empezar con todos marcados.
    await expect(composer.locator(".share-summary")).toHaveText("Se compartirá en tus 3 intercambios disponibles. Podés quitar los que querás aquí.");
  });

  test("Mis deseos: desmarcar todos o no tener grupos disponibles guarda solo en Mis deseos", async ({ page }) => {
    const { state } = await control(page);
    await changeGroups(page, THREE_GROUPS);
    await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
    const composer = page.locator(".wish-composer");
    await composer.getByLabel("Idea de regalo", { exact: true }).fill("Una libreta de tapas duras");
    await untickAll(composer);
    await expect(composer.locator(".share-summary")).toHaveText("No se compartirá en ningún intercambio: quedará solo en Mis deseos.");
    await expect(composer.locator(".share-public")).toHaveCount(0);
    await composer.getByRole("button", { name: "Guardar solo en Mis deseos", exact: true }).click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Una libreta de tapas duras", exact: true }) });
    await expect(card).toContainText("Solo en tu lista. Nadie más la ve.");
    await expect(page.locator(".wish-pool .workshop-success")).toHaveText("Idea guardada solo en Mis deseos. Nadie más la ve hasta que la compartás.");
    expect(state.calls).toBe(1);
    // Sin ningún grupo que acepte ideas: lo dice y ofrece guardar solo en Mis deseos.
    await changeGroups(page, { ...THREE_GROUPS, ...OTHER_GROUPS_OFF, "Fútbol de los jueves": { ideas: false } });
    await page.getByRole("button", { name: "Mis deseos", exact: true }).click();
    await expect(composer.locator(".share-summary")).toHaveText("Por ahora no tenés intercambios que acepten ideas: se guardará solo en Mis deseos.");
    await expect(composer.getByRole("button", { name: /^Elegir intercambios/ })).toHaveCount(0);
    await expect(composer.getByRole("button", { name: "Guardar solo en Mis deseos", exact: true })).toBeVisible();
  });

  test("intercambio que no acepta ideas: explica por qué y no ofrece el formulario", async ({ page }) => {
    await openDemoExchange(page, group);
    await page.evaluate((name) => {
      const key = "el_lazo_demo_exchanges_v1";
      const exchanges = JSON.parse(localStorage.getItem(key) ?? "[]") as Array<{ name: string; settings?: unknown }>;
      const exchange = exchanges.find((item) => item.name === name);
      if (!exchange) throw new Error("Intercambio de demostración ausente.");
      exchange.settings = { level: "a_medida", ideas: false, tastes: true, messages: true, gathering: true, ideasPublic: false, ideasNote: "", revision: 2 };
      localStorage.setItem(key, JSON.stringify(exchanges));
    }, group);
    await page.reload();
    await expect(page.getByRole("heading", { name: group, level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Agregar un deseo", exact: true })).toHaveCount(0);
    // Aunque se llegue por enlace directo, no aparece el formulario.
    await page.goto(`${page.url().split("?")[0]}?mode=demo&vista=agregar-deseo&intercambio=exc-futbol-2026`);
    await expect(page.getByRole("heading", { name: "Agregar un deseo", level: 1 })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "se compartan por otro lado" })).toBeVisible();
    await expect(page.getByLabel("¿Qué te gustaría recibir?", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Volver al intercambio", exact: true }).click();
    await expect(page.getByRole("heading", { name: group, level: 1 })).toBeVisible();
  });
});

test("administrar y agregar un deseo: texto grande, alto contraste, foco visible y sin desbordes", async ({ page }) => {
  await page.goto("/?mode=demo");
  await page.evaluate(() => localStorage.setItem("papelito-accessibility", JSON.stringify({ contrast: true, large: true })));
  await openDemoExchange(page, "Generación 2015 del colegio");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Administrar intercambio", level: 1 })).toBeFocused();
  await noOverflow(page);
  const menu = page.getByRole("navigation", { name: "Secciones de administración" });
  const ringOf = (locator: import("@playwright/test").Locator) =>
    locator.evaluate((el) => { const s = getComputedStyle(el); return { width: parseFloat(s.outlineWidth), style: s.outlineStyle }; });
  // Solo con teclado: Tab al menú, Enter abre, Shift+Tab y Enter vuelven al mismo elemento.
  await page.keyboard.press("Tab");
  const sections = [[/^Datos del intercambio/, "Datos del intercambio"], [/^Personas e invitaciones/, "Personas e invitaciones"], [/^Sorteo/, "Sorteo"], [/^Funciones del intercambio/, "Funciones del intercambio"], [/^Nueva edición/, "Nueva edición"], [/^Cerrar o eliminar/, "Cerrar o eliminar"]] as const;
  for (const [index, [item, title]] of sections.entries()) {
    if (index) await page.keyboard.press("Tab");
    const entry = menu.getByRole("button", { name: item });
    await expect(entry).toBeFocused();
    const ring = await ringOf(entry);
    expect(ring.width, title).toBeGreaterThanOrEqual(3);
    expect(ring.style, title).toBe("solid");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeFocused();
    // Ninguna sección muestra un desplegable sin título (el navegador le pondría «Details»).
    expect(await page.locator(".admin-section details:not(:has(> summary))").count(), title).toBe(0);
    for (const heading of await page.locator(".admin-section h2, .admin-section h3").all())
      if (await heading.isVisible()) expect(await contrastOf(heading), `${title}: ${await heading.innerText()}`).toBeGreaterThanOrEqual(4.5);
    await noOverflow(page);
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Volver al menú", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(entry).toBeFocused();
  }
  await touchTargets(page, ".admin-menu-item, .admin-topbar button");
  await page.getByRole("button", { name: "Volver al intercambio", exact: true }).click();
  const headerWish = page.locator(".exchange-invitation").getByRole("button", { name: "Agregar un deseo", exact: true });
  expect(await contrastOf(headerWish)).toBeGreaterThanOrEqual(4.5);
  await touchTargets(page, ".header-wish-add");
  await noOverflow(page);
  await headerWish.click();
  await expect(page.getByRole("heading", { name: "Agregar un deseo", level: 1 })).toBeVisible();
  for (const label of ["Enlace", "Precio", "Foto", "Descripción"]) await page.getByRole("button", { name: `Agregar ${label.toLowerCase()}`, exact: true }).click();
  await noOverflow(page);
  await touchTargets(page, ".add-wish-page button");
  await page.getByLabel("Descripción", { exact: true }).click();
  // Después de los detalles, la lista de intercambios y luego el guardado, todo con teclado.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Elegir intercambios · \d+ de \d+$/ })).toBeFocused();
  await page.keyboard.press("Tab");
  const save = page.getByRole("button", { name: /^Guardar y compartir en \d+ intercambios$/ });
  await expect(save).toBeFocused();
  expect(await contrastOf(page.locator(".share-summary"))).toBeGreaterThanOrEqual(4.5);
  expect(await contrastOf(page.locator(".share-public"))).toBeGreaterThanOrEqual(4.5);
  const ring = await ringOf(save);
  expect(ring.width).toBeGreaterThanOrEqual(3);
  expect(ring.style).toBe("solid");
  expect(await contrastOf(page.locator(".wish-for"))).toBeGreaterThanOrEqual(4.5);
});

/**
 * «Cerrar o eliminar» needs an account, so the demo cannot show it. The real
 * component is bundled with a fake account and a fake recent sign-in check
 * (tests/harness) and served from a fictitious origin: nothing is published
 * and nothing reaches a server.
 */
async function lifecycleHarness() {
  const root = process.cwd();
  const result = await viteBuild({
    configFile: false,
    logLevel: "error",
    root: path.join(root, "tests/harness"),
    resolve: {
      alias: [
        { find: "@/context/RealDataContext", replacement: path.join(root, "tests/harness/fake-real-data.ts") },
        { find: "@/components/RecentLoginGate", replacement: path.join(root, "tests/harness/fake-recent-login.tsx") },
        { find: /^@\//, replacement: `${path.join(root, "src")}/` },
      ],
    },
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: { write: false, minify: false, lib: { entry: path.join(root, "tests/harness/lifecycle.tsx"), formats: ["es"], fileName: "harness" } },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => ("output" in r ? r.output : []));
  const chunk = outputs.find((o) => o.type === "chunk");
  if (!chunk || chunk.type !== "chunk") throw new Error("No se armó el componente de prueba.");
  return chunk.code;
}

test("cerrar o eliminar con cuenta: sin desplegable, con sus confirmaciones y la vuelta tras volver a ingresar", async ({ page }) => {
  const code = await lifecycleHarness();
  const origin = "http://componentes.papelito.test";
  await page.route(`${origin}/**`, (route) =>
    new URL(route.request().url()).pathname === "/harness.js"
      ? route.fulfill({ contentType: "text/javascript", body: code })
      : route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="es"><meta charset="utf-8"><body><div id="root"></div><script type="module" src="/harness.js"></script></body></html>' }),
  );
  const calls = () => page.evaluate(() => (window as unknown as { __papelitoCalls: Array<{ name: string; args: unknown[] }> }).__papelitoCalls);
  const name = "Intercambio ficticio de prueba";

  await page.goto(`${origin}/?vista=administrar&intercambio=exc-ficticio&seccion=cierre`);
  const panel = page.locator(".exchange-management");
  await expect(panel.getByRole("button", { name: "Finalizar intercambio", exact: true })).toBeVisible();
  // Dentro de su sección: el contenido directo, sin desplegable ni el rótulo «Details» del navegador.
  await expect(panel.locator("details, summary")).toHaveCount(0);
  await expect(panel.getByText(/^Details$|^Detalles$/)).toHaveCount(0);
  for (const label of ["Cancelar intercambio", "Transferir organización", "Eliminar intercambio"])
    await expect(panel.getByRole("button", { name: label, exact: true })).toBeVisible();

  // Finalizar: pide confirmación, «Volver» no envía nada y confirmar envía una vez.
  await panel.getByRole("button", { name: "Finalizar intercambio", exact: true }).click();
  await expect(panel).toContainText(`Vas a finalizar «${name}»`);
  await panel.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Confirmar cierre", exact: true })).toHaveCount(0);
  expect(await calls()).toHaveLength(0);
  await panel.getByRole("button", { name: "Cancelar intercambio", exact: true }).click();
  await expect(panel).toContainText(`Vas a cancelar «${name}»`);
  await panel.getByRole("button", { name: "Confirmar cierre", exact: true }).click();
  await expect.poll(calls).toEqual([{ name: "updateExchangeLifecycle", args: ["exc-ficticio", "cancelado"] }]);

  // Transferir: sin elegir a alguien no se puede confirmar.
  await panel.getByRole("button", { name: "Transferir organización", exact: true }).click();
  const transfer = panel.getByRole("button", { name: "Confirmar transferencia", exact: true });
  await expect(transfer).toBeDisabled();
  await panel.getByLabel("¿Quién lo organizará ahora?").selectOption({ label: "Persona ficticia B" });
  await expect(transfer).toBeEnabled();
  await panel.getByRole("button", { name: "Volver", exact: true }).click();

  // Eliminar: nombre exacto y casilla; la verificación de ingreso vuelve a esta sección con el formulario abierto.
  await panel.getByRole("button", { name: "Eliminar intercambio", exact: true }).click();
  const gate = panel.locator(".fake-recent-login");
  await expect(gate).toHaveAttribute("data-return-to", "/?vista=administrar&intercambio=exc-ficticio&seccion=cierre&abrir=eliminar");
  const remove = panel.getByRole("button", { name: "Eliminar definitivamente", exact: true });
  await expect(remove).toBeDisabled();
  await panel.getByLabel(`Escribí exactamente «${name}» para confirmar`).fill(name);
  await expect(remove).toBeDisabled();
  await panel.getByRole("checkbox").check();
  await expect(remove).toBeEnabled();
  expect(await calls()).toHaveLength(1);

  // Al volver de ingresar de nuevo (`abrir=eliminar`), el formulario de eliminación ya está abierto.
  await page.goto(`${origin}/?vista=administrar&intercambio=exc-ficticio&seccion=cierre&abrir=eliminar`);
  await expect(panel.getByRole("heading", { name: `Eliminar «${name}»` })).toBeVisible();
  await expect(panel.locator("details, summary")).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("abrir")).toBeNull();

  // Fuera de una sección propia conserva su desplegable con título.
  await page.goto(`${origin}/?embebido=no`);
  await expect(panel.locator("summary")).toHaveText("Cerrar, transferir o eliminar");
});

test("intercambio: «Agregar un deseo» a la vista al abrir el grupo, aunque la etapa pida otra cosa", async ({ page }, testInfo) => {
  const phone = testInfo.project.name !== "desktop";
  const wish = page.getByRole("button", { name: "Agregar un deseo", exact: true });
  const atTop = () => expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  // Quien organiza, listo para sortear: la etapa pide el sorteo y el deseo queda arriba, compacto.
  await openDemoExchange(page, "Fútbol de los jueves");
  await atTop();
  await expect(page.locator(".stage-card .paper-button")).toHaveText("Preparar sorteo");
  await expect(wish).toHaveCount(1);
  await expect(page.locator(".exchange-invitation").getByRole("button", { name: "Agregar un deseo", exact: true })).toBeVisible();
  // En 320 y 390, en el primer pantallazo y encima de la navegación, sin desplazar.
  if (phone) expect(await aboveNav(page, wish), "«Agregar un deseo» en el primer pantallazo").toBe(true);
  else await expect(wish).toBeInViewport();
  // La tarjeta de abajo resume, sin un segundo botón con el mismo fin.
  await expect(page.locator(".wish-entry")).toContainText("Todavía no compartiste ideas acá.");
  await expect(page.locator(".wish-entry").getByRole("button", { name: "Ver Mis deseos", exact: true })).toBeVisible();
  await wish.click();
  await expect(page.getByRole("heading", { name: "Agregar un deseo", level: 1 })).toBeVisible();
  await expect(page.locator(".wish-for")).toHaveText("Para Fútbol de los jueves");

  // Participante con su papelito sin abrir: «Abrir mi papelito» sigue siendo la acción principal y también se ve.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  await atTop();
  const paper = page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true });
  await expect(page.locator(".stage-card .paper-button")).toHaveCount(1);
  await expect(wish).toHaveCount(1);
  if (phone) expect(await aboveNav(page, wish)).toBe(true);
  if (testInfo.project.name !== "mobile-320") expect(await aboveNav(page, paper, 8), "«Abrir mi papelito» sin desplazar y con al menos 8 px sobre la barra").toBe(true);
  // Año Nuevo tiene el título más largo de la demo: también debe dejar el botón con aire.
  await openDemoExchange(page, "Brindis de Año Nuevo — Vecinos Curridabat");
  await atTop();
  await expect(paper).toBeVisible();
  if (testInfo.project.name !== "mobile-320") expect(await aboveNav(page, paper, 8), "«Abrir mi papelito» en Año Nuevo con al menos 8 px sobre la barra").toBe(true);

  // Papelito sin abrir: todavía no hay un «Volver a ver».
  await expect(page.getByRole("button", { name: "Volver a ver mi papelito" })).toHaveCount(0);

  // Papelito abierto con deseos: la etapa misma ofrece volver a verlo, una sola vez.
  await openDemoExchange(page, "Equipo de Soporte");
  await expect(page.locator(".stage-card .paper-button")).toHaveText("Volver a ver mi papelito");
  await expect(page.getByRole("button", { name: "Volver a ver mi papelito" })).toHaveCount(1);

  // Si la etapa ya ofrece agregar un deseo, ese es el único botón.
  await page.evaluate(() => {
    const key = "el_lazo_demo_wishes_v1";
    const wishes = JSON.parse(localStorage.getItem(key) ?? "[]") as Array<{ exchangeId?: string; selectedInExchanges?: string[] }>;
    for (const item of wishes) {
      item.selectedInExchanges = (item.selectedInExchanges ?? (item.exchangeId ? [item.exchangeId] : [])).filter((id) => id !== "exc-soporte-2026");
      if (item.exchangeId === "exc-soporte-2026") delete item.exchangeId;
    }
    localStorage.setItem(key, JSON.stringify(wishes));
  });
  await openDemoExchange(page, "Equipo de Soporte");
  await atTop();
  await expect(page.locator(".stage-card .paper-button")).toHaveText("Agregar un deseo");
  await expect(wish).toHaveCount(1);
  await expect(page.locator(".exchange-invitation").getByRole("button", { name: "Agregar un deseo" })).toHaveCount(0);
  // …y el papelito ya abierto no se pierde: su tarjeta, con el tema, lleva de vuelta sin mostrar el nombre.
  const again = page.getByRole("button", { name: "Volver a ver mi papelito", exact: true });
  await expect(again).toHaveCount(1);
  await expect(again).toHaveClass(/paper-again/);
  await expect(again).toContainText("Tu papelito");
  await expect(again).not.toContainText("Raquel");
  if (testInfo.project.name !== "mobile-320") expect(await aboveNav(page, again), "«Volver a ver mi papelito» sin desplazar").toBe(true);
  await noOverflow(page);
  await again.click();
  await expect(page.locator(".paper-secret-card")).toBeVisible();
  await page.getByRole("button", { name: "Volver al intercambio" }).click();
  await expect(page.getByRole("heading", { name: "Equipo de Soporte", level: 1 })).toBeVisible();
});

let cachedThemeHarness: Promise<{ js: string; css: string }> | null = null;

async function themeSurfacesHarness() {
  if (cachedThemeHarness) return cachedThemeHarness;
  cachedThemeHarness = (async () => {
    const root = process.cwd();
    const result = await viteBuild({
      configFile: false,
      logLevel: "error",
      root: path.join(root, "tests/harness"),
      resolve: {
        alias: [
          { find: "next/link", replacement: path.join(root, "tests/harness/fake-next-link.tsx") },
          { find: "@/context/RealDataContext", replacement: path.join(root, "tests/harness/fake-real-data.ts") },
          { find: "@/lib/data/personal-link-actions", replacement: path.join(root, "tests/harness/fake-personal-link-actions.ts") },
          { find: "@/lib/data/photo-actions", replacement: path.join(root, "tests/harness/fake-personal-link-actions.ts") },
          { find: /^@\//, replacement: `${path.join(root, "src")}/` },
        ],
      },
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      build: {
        write: false,
        minify: false,
        cssCodeSplit: false,
        lib: {
          entry: path.join(root, "tests/harness/theme-surfaces.tsx"),
          formats: ["es"],
          fileName: "harness",
        },
      },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => ("output" in r ? r.output : []));
    const chunk = outputs.find((o) => o.type === "chunk");
    const cssAsset = outputs.find((o) => o.type === "asset" && o.fileName.endsWith(".css"));
    if (!chunk || chunk.type !== "chunk") throw new Error("No se armó el harness de temas.");
    const css = cssAsset && cssAsset.type === "asset" ? String(cssAsset.source) : "";
    return { js: chunk.code, css };
  })();
  return cachedThemeHarness;
}

test("temas visuales: variante estable, motivos accesibles y aplicación en todas las superficies", async ({ page }, testInfo) => {
  // 1. Tablero real de la demo: cada tarjeta aplica ocasión, variante determinista, sello en fecha y motivo sin <text>.
  const cards = page.locator(".paper-invitation:visible");
  await expect(cards).toHaveCount(8);
  const cardVariants = await cards.evaluateAll((els) =>
    els.map((el) => ({
      name: el.querySelector(".paper-invitation-body > strong")?.textContent?.trim() ?? "",
      theme: el.getAttribute("data-theme"),
      variant: el.getAttribute("data-theme-variant"),
      hasOccasionClass: Array.from(el.classList).some((c) => c.startsWith("occasion-")),
      hasVariantClass: Array.from(el.classList).some((c) => c.startsWith("theme-variant-")),
      motifAriaHidden: el.querySelector(".theme-card-motif")?.getAttribute("aria-hidden"),
      hasDateEmblem: !!el.querySelector(".paper-date-stamp .paper-date-emblem svg"),
      svgTexts: el.querySelectorAll("svg text").length,
    })),
  );
  expect(cardVariants.length).toBe(8);
  for (const card of cardVariants) {
    expect(card.hasOccasionClass, `${card.name} clase de tema`).toBe(true);
    expect(card.hasVariantClass, `${card.name} clase de variante`).toBe(true);
    expect(["0", "1", "2"]).toContain(card.variant);
    expect(card.motifAriaHidden).toBe("true");
    expect(card.hasDateEmblem, `${card.name} sello temático en fecha`).toBe(true);
    expect(card.svgTexts, `${card.name} no debe tener <text> en SVGs`).toBe(0);
  }
  const distinctVariants = new Set(cardVariants.map((c) => c.variant));
  expect(distinctVariants.size, "La variante debe variar entre intercambios").toBeGreaterThanOrEqual(2);

  // Recargar mantiene exactamente las mismas variantes deterministas.
  await page.reload();
  await expect(cards).toHaveCount(8);
  const cardVariantsReload = await cards.evaluateAll((els) =>
    els.map((el) => [el.querySelector(".paper-invitation-body > strong")?.textContent?.trim() ?? "", el.getAttribute("data-theme-variant")]),
  );
  expect(cardVariantsReload).toEqual(cardVariants.map((c) => [c.name, c.variant]));

  // 2. Detalle del intercambio, franja >= 28px, margen en móvil y RibbonReveal (cerrado y abierto) en Navidad.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  const header = page.locator(".exchange-invitation");
  await expect(header.locator(".theme-motifs")).toHaveAttribute("aria-hidden", "true");
  const bandBox = await header.locator(".theme-header-band-svg").boundingBox();
  expect(bandBox).not.toBeNull();
  expect(bandBox!.height).toBeGreaterThanOrEqual(28);
  expect(bandBox!.height).toBeLessThanOrEqual(38);
  expect(await header.locator("svg text").count()).toBe(0);
  await expect(page.locator(".stage-stamp")).toBeVisible();

  const detailPaperButton = page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true });
  if (testInfo.project.name === "mobile-390") {
    const paperBox = await detailPaperButton.boundingBox();
    const navBox = await page.locator(".paper-navigation").boundingBox();
    expect(paperBox && navBox ? navBox.y - (paperBox.y + paperBox.height) : 0).toBeGreaterThanOrEqual(9);
  }

  await detailPaperButton.click();
  const closedReveal = page.locator(".paper-reveal.occasion-navidad");
  await expect(closedReveal).toBeVisible();
  await expect(closedReveal.locator(".reveal-seal")).toBeVisible();
  await expect(closedReveal.locator(".reveal-ribbon-v")).toBeVisible();
  await expect(closedReveal.locator(".reveal-ribbon-h")).toBeVisible();
  await expect(closedReveal.locator(".reveal-flap")).toBeVisible();
  await expect(closedReveal.locator(".reveal-object-svg")).toBeVisible();
  await expect(closedReveal.locator(".reveal-letter-text")).toBeVisible();
  await closedReveal.getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  const openReveal = page.locator(".paper-reveal.occasion-navidad .paper-name-note");
  await expect(openReveal).toBeVisible();
  await expect(openReveal.locator(".paper-secret-seal")).toBeVisible();
  await expect(openReveal.locator(".paper-secret-ribbon")).toBeVisible();
  await expect(openReveal.locator(".paper-secret-ornament-svg")).toBeVisible();

  // 3. Brindis de Año Nuevo activo + «Terminados (3)» exponen los 4 temas nuevos de Costa Rica con sus motivos.
  await page.getByRole("button", { name: "Intercambios", exact: true }).click();
  const activeAnoNuevo = page.locator(".paper-exchanges .paper-invitation.occasion-ano_nuevo");
  await expect(activeAnoNuevo).toHaveCount(1);
  await expect(activeAnoNuevo.locator(".theme-card-motif")).toHaveAttribute("aria-hidden", "true");
  await expect(activeAnoNuevo.locator(".paper-date-emblem")).toBeVisible();

  await page.locator(".paper-archive summary").click();
  for (const crTheme of ["dia_madre", "fiestas_patrias", "oficina"]) {
    const crCard = page.locator(`.paper-archive .paper-invitation.occasion-${crTheme}`);
    await expect(crCard).toHaveCount(1);
    await expect(crCard.locator(".theme-card-motif")).toHaveAttribute("aria-hidden", "true");
    await expect(crCard.locator(".paper-date-emblem")).toBeVisible();
  }

  // 4. Administrar › Datos mantiene el nombre del tema en >= 14 px también en teléfono.
  await openDemoExchange(page, "Fútbol de los jueves");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await page.getByRole("button", { name: "Datos" }).click();
  await expect(page.locator(".theme-picker--full [data-theme-option]").first()).toBeVisible();
  const adminPickerSizes = await page.locator(".theme-picker--full .theme-choice-text").evaluateAll((els) =>
    els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
  expect(adminPickerSizes.length).toBeGreaterThanOrEqual(4);
  for (const sz of adminPickerSizes) {
    expect(sz).toBeGreaterThanOrEqual(14);
  }
});

test("accesibilidad: contraste >= 4.5:1, cero superposición y papelito/enlace en todos los temas y variantes", async ({ page }) => {
  test.slow();
  const { js, css } = await themeSurfacesHarness();
  const origin = "http://temas.papelito.test";
  await page.route(`${origin}/**`, (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/harness.js") return route.fulfill({ contentType: "text/javascript", body: js });
    if (pathname === "/harness.css") return route.fulfill({ contentType: "text/css", body: css });
    return route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/harness.css"><body><div id="root"></div><script type="module" src="/harness.js"></script></body></html>',
    });
  });

  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  // Interruptor apagado en selector: muestra 4 temas originales, pero conserva un intercambio ya guardado con tema nuevo.
  await page.goto(`${origin}/?theme=ano_nuevo&variant=0&extraThemes=0`);
  await expect(page.locator("[data-theme-option]").first(), `Errores de página: ${pageErrors.join("; ")}`).toBeVisible();
  const limitedThemes = await page.locator("[data-theme-option]").evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-theme-option")!).filter(Boolean),
  );
  expect(limitedThemes).toEqual(["navidad", "amistad", "cumpleanos", "general"]);
  await expect(page.locator("[data-surface='header']")).toHaveAttribute("data-theme", "ano_nuevo");
  await expect(page.locator("[data-surface='reveal-closed'] .paper-reveal")).toHaveAttribute("data-theme", "ano_nuevo");

  // Selector con interruptor encendido (demo/entorno habilitado): descubre los 8 temas con miniaturas accesibles y >= 14 px.
  await page.goto(`${origin}/?theme=general&variant=0`);
  await expect(page.locator("[data-theme-option]").first(), `Errores de página: ${pageErrors.join("; ")}`).toBeVisible();
  const themes = await page.locator("[data-theme-option]").evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-theme-option")!).filter(Boolean),
  );
  expect(themes.length).toBe(8);
  await expect(page.locator(".theme-mini-svg").first()).toHaveAttribute("aria-hidden", "true");
  expect(await page.locator("[data-surface='picker'] svg text").count()).toBe(0);
  const pickerFontSizes = await page.locator("[data-surface='picker'] .theme-choice-text").evaluateAll((els) =>
    els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
  for (const sz of pickerFontSizes) expect(sz).toBeGreaterThanOrEqual(14);

  async function assertZeroDecorTextOverlap(surfaceSelector: string, decorSelector: string, textContainerSelector: string, ctxLabel: string) {
    const overlaps = await page.locator(surfaceSelector).evaluate((root, args) => {
      const decorNodes = Array.from(root.querySelectorAll<HTMLElement | SVGElement>(args.decorSelector));
      const textContainers = Array.from(root.querySelectorAll<HTMLElement>(args.textContainerSelector));
      const decorBoxes = decorNodes
        .map((node) => {
          const r = node.getBoundingClientRect();
          return r.width > 0 && r.height > 0 ? r : null;
        })
        .filter((r): r is DOMRect => r !== null);

      const textBoxes: Array<{ label: string; rect: DOMRect }> = [];
      for (const el of textContainers) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let textNode: Node | null;
        while ((textNode = walker.nextNode())) {
          if (!textNode.nodeValue || !textNode.nodeValue.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(textNode);
          for (const rect of Array.from(range.getClientRects())) {
            if (rect.width > 0.5 && rect.height > 0.5) {
              textBoxes.push({ label: textNode.nodeValue.trim().slice(0, 32), rect });
            }
          }
        }
      }

      const hits: string[] = [];
      for (const d of decorBoxes) {
        for (const t of textBoxes) {
          const xOverlap = Math.min(d.right, t.rect.right) - Math.max(d.left, t.rect.left);
          const yOverlap = Math.min(d.bottom, t.rect.bottom) - Math.max(d.top, t.rect.top);
          if (xOverlap > 1 && yOverlap > 1) {
            hits.push(`text "${t.label}" (${t.rect.left.toFixed(1)},${t.rect.top.toFixed(1)}..${t.rect.right.toFixed(1)},${t.rect.bottom.toFixed(1)}) x decor (${d.left.toFixed(1)},${d.top.toFixed(1)}..${d.right.toFixed(1)},${d.bottom.toFixed(1)})`);
          }
        }
      }
      return hits;
    }, { decorSelector, textContainerSelector });
    expect(overlaps, `${ctxLabel} superposición adorno/texto`).toEqual([]);
  }

  for (const theme of themes) {
    for (const variant of [0, 1, 2] as const) {
      await page.goto(`${origin}/?theme=${theme}&variant=${variant}`);
      await expect(page.locator("[data-surface='header'] h1")).toBeVisible();
      const checks = [
        "[data-surface='header'] .occasion-label",
        "[data-surface='header'] .workshop-step",
        "[data-surface='header'] h1",
        "[data-surface='header'] .stage-stamp",
        "[data-surface='header'] .stage-card h2",
        "[data-surface='header'] .stage-card .paper-button",
        "[data-surface='join'] .join-theme-badge",
        "[data-surface='join'] h1",
        "[data-surface='join'] .paper-button",
        "[data-surface='join'] .join-footer a",
        "[data-surface='reveal-closed'] .reveal-theme-pill",
        "[data-surface='reveal-closed'] .reveal-exchange-name",
        "[data-surface='reveal-closed'] .paper-reveal-closed .paper-button",
        "[data-surface='reveal-open'] .paper-name-tab",
        "[data-surface='reveal-open'] h1",
        "[data-surface='reveal-open'] .paper-secret-theme-lead",
        "[data-surface='reveal-open'] .paper-wish-priority[data-priority='alta']",
        "[data-surface='reveal-open'] .paper-wish-priority[data-priority='media']",
        "[data-surface='reveal-open'] .paper-wish-priority[data-priority='baja']",
        "[data-surface='personal-closed'] .join-theme-badge",
        "[data-surface='personal-closed'] .paper-button",
        "[data-surface='personal-open'] .personal-receiver",
        "[data-surface='picker'] .theme-choice-text",
      ];
      for (const sel of checks) {
        expect(await contrastOf(page.locator(sel).first()), `${theme} v${variant} -> ${sel}`).toBeGreaterThanOrEqual(4.5);
      }

      // Franja de encabezado visible (28..38 px) y sin superposición geométrica en encabezado, papelito abierto ni enlace personal.
      const bandBox = await page.locator("[data-surface='header'] .theme-header-band-svg").boundingBox();
      expect(bandBox, `${theme} v${variant} franja`).not.toBeNull();
      expect(bandBox!.height).toBeGreaterThanOrEqual(28);
      expect(bandBox!.height).toBeLessThanOrEqual(38);
      await assertZeroDecorTextOverlap(
        "[data-surface='header'] .exchange-invitation",
        ".theme-motifs--header-band",
        ".workshop-step, h1, .occasion-label, .event-facts dt, .event-facts dd",
        `${theme} v${variant} header`,
      );
      await assertZeroDecorTextOverlap(
        "[data-surface='reveal-open'] .paper-secret-card",
        ".paper-secret-face, .paper-secret-ornament-svg, .paper-secret-ribbon, .paper-secret-seal",
        ".paper-name-tab, p, h1, .paper-person-name, .paper-name-footer span",
        `${theme} v${variant} reveal-open`,
      );
      await assertZeroDecorTextOverlap(
        "[data-surface='personal-open'] .personal-themed-card",
        ".theme-motifs--header-band, .personal-result-ribbon, .personal-result-seal, .paper-secret-ornament",
        ".join-theme-badge, .workshop-step, h1, .personal-label, .personal-receiver, .personal-receiver-name, .personal-theme-lead, h3, li, dt, dd",
        `${theme} v${variant} personal-open`,
      );

      // Enlace personal cerrado: sobre sellado visible (no ilustración abierta) y lacre visible.
      const personalClosed = page.locator("[data-surface='personal-closed'] .personal-themed-card");
      await expect(personalClosed.locator(".reveal-letter")).toBeVisible();
      await expect(personalClosed.locator(".reveal-seal")).toBeVisible();
      await expect(personalClosed.locator(".paper-illustration")).toHaveCount(0);

      // Papelito cerrado: listones completos, solapa, objeto propio, etiqueta separada y sello sin tapar.
      const closed = page.locator("[data-surface='reveal-closed']");
      await expect(closed.locator(".reveal-flap")).toBeVisible();
      await expect(closed.locator(".reveal-object-svg")).toBeVisible();
      const sealLocator = closed.locator(".reveal-seal");
      await sealLocator.scrollIntoViewIfNeeded();
      const closedMetrics = await closed.evaluate((root) => {
        const letterEl = root.querySelector<HTMLElement>(".reveal-letter")!;
        const vRibbonEl = root.querySelector<HTMLElement>(".reveal-ribbon-v")!;
        const hRibbonEl = root.querySelector<HTMLElement>(".reveal-ribbon-h")!;
        const sealEl = root.querySelector<HTMLElement>(".reveal-seal")!;
        const seal = sealEl.getBoundingClientRect();
        const caption = root.querySelector<HTMLElement>(".reveal-letter-text")!.getBoundingClientRect();
        const hit = document.elementFromPoint(seal.left + seal.width / 2, seal.top + seal.height / 2);
        const captionOverSeal =
          Math.min(seal.right, caption.right) > Math.max(seal.left, caption.left) + 1 &&
          Math.min(seal.bottom, caption.bottom) > Math.max(seal.top, caption.top) + 1;
        return {
          vRatio: vRibbonEl.offsetHeight / letterEl.clientHeight,
          hRatio: hRibbonEl.offsetWidth / letterEl.clientWidth,
          captionOverSeal,
          sealHit: !!hit && (hit === sealEl || sealEl.contains(hit)),
        };
      });
      expect(closedMetrics.vRatio, `${theme} v${variant} listón vertical`).toBeGreaterThanOrEqual(0.98);
      expect(closedMetrics.hRatio, `${theme} v${variant} listón horizontal`).toBeGreaterThanOrEqual(0.98);
      expect(closedMetrics.captionOverSeal, `${theme} v${variant} etiqueta no tapa sello`).toBe(false);
      expect(closedMetrics.sealHit, `${theme} v${variant} centro del sello visible`).toBe(true);

      // Enlace de invitación con color de tema (no azul navegador) y foco visible.
      if (variant === 0) {
        const footerLink = page.locator("[data-surface='join'] .join-footer a");
        await footerLink.focus();
        const linkStyle = await footerLink.evaluate((el) => {
          const cs = getComputedStyle(el);
          return {
            color: cs.color,
            outlineStyle: cs.outlineStyle,
            outlineWidth: parseFloat(cs.outlineWidth) || 0,
          };
        });
        expect(linkStyle.color, `${theme} .join-footer a color`).not.toBe("rgb(0, 0, 238)");
        expect(linkStyle.outlineStyle, `${theme} .join-footer a foco visible`).not.toBe("none");
        expect(linkStyle.outlineWidth, `${theme} .join-footer a grosor foco`).toBeGreaterThanOrEqual(2);
      }

      expect(await page.locator("svg text").count(), `${theme} v${variant} SVG text`).toBe(0);
      await noOverflow(page);
    }

    // Alto contraste + texto grande por tema (variante 0)
    await page.goto(`${origin}/?theme=${theme}&variant=0&highContrast=true&largeText=true`);
    await expect(page.locator("[data-surface='header'] h1")).toBeVisible();
    for (const sel of [
      "[data-surface='header'] .occasion-label",
      "[data-surface='header'] .stage-stamp",
      "[data-surface='header'] .stage-card .paper-button",
      "[data-surface='join'] .paper-button",
      "[data-surface='join'] .join-footer a",
      "[data-surface='reveal-closed'] .paper-reveal-closed .paper-button",
      "[data-surface='reveal-open'] .paper-wish-priority[data-priority='alta']",
      "[data-surface='reveal-open'] .paper-wish-priority[data-priority='media']",
      "[data-surface='reveal-open'] .paper-wish-priority[data-priority='baja']",
      "[data-surface='personal-closed'] .paper-button",
    ]) {
      expect(await contrastOf(page.locator(sel).first()), `HC ${theme} -> ${sel}`).toBeGreaterThanOrEqual(4.5);
    }
    await noOverflow(page);
  }
});

test("papelito cerrado y detalle: botón >= 8 px en 320x740 y 390x844, tocar sobre abre y sin desbordes", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-320") await page.setViewportSize({ width: 320, height: 740 });
  if (testInfo.project.name === "mobile-390") await page.setViewportSize({ width: 390, height: 844 });
  const isPhone = testInfo.project.name.startsWith("mobile");

  async function prepSupportUnrevealed() {
    await page.clock.setFixedTime(new Date("2026-11-04T12:00:00-06:00"));
    await page.goto("/?mode=demo");
    await page.evaluate(() => {
      localStorage.removeItem("el_lazo_demo_exchanges_v1");
      localStorage.removeItem("papelito-reveal-style");
      localStorage.setItem("papelito-guide-seen", "yes");
      localStorage.setItem("papelito-demo-install-welcome-v1", "yes");
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Mis intercambios", level: 1 })).toBeVisible();
    await page.evaluate(() => {
      const key = "el_lazo_demo_exchanges_v1";
      const list = JSON.parse(localStorage.getItem(key) ?? "[]");
      const sup = list.find((item: { id: string }) => item.id === "exc-soporte-2026");
      if (sup?.assignment) sup.assignment.revealed = false;
      localStorage.setItem(key, JSON.stringify(list));
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Mis intercambios", level: 1 })).toBeVisible();
  }

  for (const target of [
    { key: "navidad", name: "Navidad en Familia Carvajal", id: "exc-navidad-2026", requireDetailGap: true },
    { key: "general", name: "Equipo de Soporte", id: "exc-soporte-2026", requireDetailGap: true },
    { key: "ano_nuevo", name: "Brindis de Año Nuevo — Vecinos Curridabat", id: "exc-anonuevo-2027", requireDetailGap: false },
  ]) {
    await prepSupportUnrevealed();
    await page.goto(`/?mode=demo&vista=intercambio&intercambio=${target.id}`);
    await expect(page.getByRole("heading", { name: target.name, level: 1 })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await noOverflow(page);

    const detailBtn = page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true });
    if (isPhone && (target.requireDetailGap || testInfo.project.name === "mobile-390")) {
      const minMargin = target.key === "ano_nuevo" ? 13 : 8;
      expect(await aboveNav(page, detailBtn, minMargin), `${target.name} detalle >= ${minMargin} px`).toBe(true);
    }

    await detailBtn.click();
    await expect(page.locator(".paper-reveal-closed")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await noOverflow(page);

    const closedBtn = page.locator(".paper-reveal-closed .paper-button");
    if (isPhone) {
      expect(await aboveNav(page, closedBtn, 8), `${target.name} papelito cerrado >= 8 px`).toBe(true);
    }
  }

  // Tocar directamente el sobre decorativo también abre el papelito.
  await prepSupportUnrevealed();
  await page.goto("/?mode=demo&vista=intercambio&intercambio=exc-navidad-2026");
  await page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await expect(page.locator(".paper-reveal-closed .reveal-letter")).toBeVisible();
  await page.locator(".paper-reveal-closed .reveal-letter").click();
  await expect(page.locator(".paper-secret-card")).toBeVisible();
  await noOverflow(page);
});

test("selector de temas: ningún nombre desborda en creación ni administración", async ({ page }) => {
  await openBoard(page);
  await page.getByRole("button", { name: "Crear intercambio", exact: true }).click();
  await expect(page.locator(".theme-picker--compact")).toBeVisible();
  const compactIssues = await page.locator(".theme-picker--compact .theme-choice--rich").evaluateAll((btns) =>
    btns
      .map((btn) => {
        const label = btn.querySelector<HTMLElement>(".theme-choice-text")!;
        const br = btn.getBoundingClientRect();
        const lr = label.getBoundingClientRect();
        return {
          text: label.textContent?.trim(),
          overflow: label.scrollWidth > label.clientWidth + 1 || lr.right > br.right + 1 || lr.left < br.left - 1,
        };
      })
      .filter((item) => item.overflow),
  );
  expect(compactIssues).toEqual([]);
  await noOverflow(page);

  await openDemoExchange(page, "Fútbol de los jueves");
  await page.locator(".stage-card").getByRole("button", { name: "Administrar intercambio", exact: true }).click();
  await page.getByRole("button", { name: "Datos" }).click();
  await expect(page.locator(".theme-picker--full")).toBeVisible();
  const adminIssues = await page.locator(".theme-picker--full .theme-choice--rich").evaluateAll((btns) =>
    btns
      .map((btn) => {
        const label = btn.querySelector<HTMLElement>(".theme-choice-text")!;
        const br = btn.getBoundingClientRect();
        const lr = label.getBoundingClientRect();
        return {
          text: label.textContent?.trim(),
          fs: parseFloat(getComputedStyle(label).fontSize),
          overflow: label.scrollWidth > label.clientWidth + 1 || lr.right > br.right + 1,
        };
      })
      .filter((item) => item.overflow || item.fs < 14),
  );
  expect(adminIssues).toEqual([]);
  await noOverflow(page);
});

test("apertura en 3 tiempos, movimiento reducido, fallo de servidor y diseño de papel doblado", async ({ page }) => {
  const { js, css } = await themeSurfacesHarness();
  const origin = "http://apertura.papelito.test";
  await page.route(`${origin}/**`, (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/harness.js") return route.fulfill({ contentType: "text/javascript", body: js });
    if (pathname === "/harness.css") return route.fulfill({ contentType: "text/css", body: css });
    return route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/harness.css"><body><div id="root"></div><script type="module" src="/harness.js"></script></body></html>',
    });
  });

  // 1. Movimiento reducido: apertura instantánea.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${origin}/?mode=reveal-closed&theme=navidad&variant=0&reducedMotion=true`);
  await expect(page.locator("[data-surface='reveal-closed'] .paper-reveal-closed")).toBeVisible();
  const reducedStart = Date.now();
  await page.locator("[data-surface='reveal-closed'] .paper-reveal-closed .paper-button").click();
  await expect(page.locator("[data-surface='reveal-closed'] .paper-secret-card")).toBeVisible();
  expect(Date.now() - reducedStart).toBeLessThan(350);

  // 2. Movimiento normal: secuencia animada (< 1 s) con clase .is-opening intermedia.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`${origin}/?mode=reveal-closed&theme=cumpleanos&variant=1`);
  await expect(page.locator("[data-surface='reveal-closed'] .paper-reveal-closed")).toBeVisible();
  const normalStart = Date.now();
  await page.locator("[data-surface='reveal-closed'] .paper-reveal-closed .paper-button").click();
  await expect(page.locator("[data-surface='reveal-closed'] .reveal-letter.is-opening")).toBeVisible();
  await expect(page.locator("[data-surface='reveal-closed'] .paper-secret-card")).toBeVisible({ timeout: 2000 });
  const elapsed = Date.now() - normalStart;
  expect(elapsed).toBeGreaterThanOrEqual(500);
  expect(elapsed).toBeLessThan(1000);

  // 3. Fallo en apertura: el sobre permanece cerrado y muestra alerta sin filtrar nombre.
  await page.goto(`${origin}/?mode=reveal-closed&theme=navidad&variant=0&failReveal=1`);
  await expect(page.locator("[data-surface='reveal-closed'] .paper-reveal-closed")).toBeVisible();
  await page.locator("[data-surface='reveal-closed'] .paper-reveal-closed .paper-button").click();
  await expect(page.locator("[data-surface='reveal-closed'] [role='alert']")).toBeVisible();
  await expect(page.locator("[data-surface='reveal-closed'] .paper-reveal-closed")).toBeVisible();
  await expect(page.locator("[data-surface='reveal-closed'] .paper-secret-card")).toHaveCount(0);

  // 4. Papel doblado: diseño propio con dobleces, esquina y sello sin elementos de sobre.
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  await page.locator(".stage-card").getByRole("button", { name: "Abrir mi papelito", exact: true }).click();
  await page.locator(".reveal-choices").getByRole("button", { name: "Papel doblado", exact: true }).click();
  const fold = page.locator(".letter-fold");
  await expect(fold).toBeVisible();
  await expect(fold.locator(".reveal-fold-crease-h")).toBeVisible();
  await expect(fold.locator(".reveal-fold-corner")).toBeVisible();
  await expect(fold.locator(".reveal-fold-stamp")).toBeVisible();
  await expect(fold.locator(".reveal-flap")).toHaveCount(0);
  await expect(fold.locator(".reveal-ribbon-h")).toHaveCount(0);
});

test("navegación en cabecera en escritorio, barra inferior en móvil y dos columnas en detalle", async ({ page }, testInfo) => {
  await openBoard(page);
  const isMobile = testInfo.project.name.startsWith("mobile");

  if (isMobile) {
    await expect(page.locator(".paper-navigation")).toBeVisible();
    await expect(page.locator(".paper-header-nav")).toBeHidden();
    await expect(page.locator(".paper-navigation button[aria-current='page']")).toContainText("Intercambios");
    await page.locator(".paper-navigation").getByRole("button", { name: "Mis deseos", exact: true }).click();
    await expect(page.locator(".paper-navigation button[aria-current='page']")).toContainText("Mis deseos");
    await noOverflow(page);
    return;
  }

  await expect(page.locator(".paper-header-nav")).toBeVisible();
  await expect(page.locator(".paper-navigation")).toBeHidden();
  await expect(page.locator(".paper-header-nav button[aria-current='page']")).toContainText("Intercambios");

  await page.locator(".paper-header-nav").getByRole("button", { name: "Mis deseos", exact: true }).click();
  await expect(page.locator(".paper-header-nav button[aria-current='page']")).toContainText("Mis deseos");
  await noOverflow(page);

  await page.locator(".paper-header-nav").getByRole("button", { name: "Mi cuenta", exact: true }).click();
  await expect(page.locator(".paper-header-nav button[aria-current='page']")).toContainText("Mi cuenta");
  await noOverflow(page);

  await page.locator(".paper-header-nav").getByRole("button", { name: "Intercambios", exact: true }).click();
  await openDemoExchange(page, "Navidad en Familia Carvajal");
  const mainBox = (await page.locator(".detail-main").boundingBox())!;
  const asideBox = (await page.locator(".detail-aside").boundingBox())!;
  expect(asideBox.x).toBeGreaterThan(mainBox.x + mainBox.width * 0.8);
  const stageBeforeAside = await page.evaluate(() => {
    const stage = document.querySelector(".stage-card");
    const aside = document.querySelector(".detail-aside");
    return Boolean(stage && aside && (stage.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(stageBeforeAside).toBe(true);
  await page.locator(".exchange-more-list details > summary").first().click();
  await expect(page.locator(".exchange-more-list details[open]")).toHaveCount(1);
  await noOverflow(page);
});

test("vista previa OG: 8 imágenes estáticas 1200x630 y metadatos privados de /unirse/[token]", async ({ page }) => {
  const expectedThemes = [
    "navidad",
    "amistad",
    "cumpleanos",
    "general",
    "dia_madre",
    "fiestas_patrias",
    "oficina",
    "ano_nuevo",
  ] as const;

  for (const theme of expectedThemes) {
    const res = await page.request.get(`/og-theme-${theme}.png`);
    expect(res.status(), `/og-theme-${theme}.png HTTP`).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
    const buf = await res.body();
    expect(buf.readUInt32BE(16), `${theme} width`).toBe(1200);
    expect(buf.readUInt32BE(20), `${theme} height`).toBe(630);
  }

  const secretToken = "token-ficticio-secreto-9988";
  const inviteHtmlRes = await page.request.get(`/unirse/${secretToken}`, {
    headers: { "User-Agent": "WhatsApp/2.24.0" },
  });
  expect(inviteHtmlRes.status()).toBe(200);
  const html = await inviteHtmlRes.text();
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0] ?? html;
  const previewTags = (
    head.match(/<(?:title\b[^>]*>[\s\S]*?<\/title>|meta\b[^>]*>|link\b[^>]*>)/gi) ?? []
  ).join("\n");
  expect(previewTags).toContain("/og-theme-general.png");
  expect(previewTags).toContain("Invitación a un intercambio — Papelito");
  expect(previewTags).toContain("noindex");
  expect(previewTags).not.toContain(secretToken);

  await page.goto(`/unirse/${secretToken}`);
  await expect(page.getByRole("heading", { name: "Invitación no disponible" })).toBeVisible();
  await noOverflow(page);
});

test("tablero y detalle: contraste >= 4.5:1 en pastillas de Por hacer y notas anónimas", async ({ page }) => {
  await openBoard(page);
  await expect(page.locator(".paper-task--urgent").first()).toBeVisible();
  const duePills = page.locator(".paper-task-due");
  const dueCount = await duePills.count();
  expect(dueCount).toBeGreaterThan(0);
  for (let i = 0; i < dueCount; i++) {
    const pill = duePills.nth(i);
    if (!(await pill.isVisible())) continue;
    const size = await pill.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(14);
    expect(await contrastOf(pill)).toBeGreaterThanOrEqual(4.5);
  }

  await openDemoExchange(page, "Navidad en Familia Carvajal");
  await page.evaluate(() => {
    localStorage.setItem(
      "papelito-demo-messages:exc-navidad-2026:1",
      JSON.stringify([
        {
          id: "msg-1",
          direction: "receiving",
          messages: [
            { id: "m1", body: "¿Qué color preferís?", mine: false, createdAt: "2026-11-03T18:15:00Z" },
            { id: "m2", body: "Verde pino o beige.", mine: true, createdAt: "2026-11-03T19:05:00Z" },
          ],
        },
        { id: "msg-2", direction: "giving", messages: [] },
      ]),
    );
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Navidad en Familia Carvajal", level: 1 })).toBeVisible();
  const anon = page.locator(".anonymous-sheet");
  await anon.getByRole("button", { name: "Quien me regala", exact: true }).click();
  await expect(anon.locator(".message-bubble")).toHaveCount(2);
  await expect(anon.locator(".message-bubble").first()).toContainText("Tu amigo secreto");
  await expect(anon.locator(".message-bubble.mine")).toContainText("Tu respuesta");
  for (const sel of [
    ".message-bubble:not(.mine) .message-kicker",
    ".message-bubble:not(.mine) strong",
    ".message-bubble:not(.mine) p",
    ".message-bubble:not(.mine) time",
    ".message-bubble.mine .message-kicker",
    ".message-bubble.mine strong",
    ".message-bubble.mine p",
    ".message-bubble.mine time",
  ]) {
    expect(await contrastOf(anon.locator(sel).first()), sel).toBeGreaterThanOrEqual(4.5);
  }
  await noOverflow(page);
});


