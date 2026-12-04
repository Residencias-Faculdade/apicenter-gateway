import { bootstrapApplication, createApplication } from '@angular/platform-browser';
import { createCustomElement } from '@angular/elements';

import { appConfig } from './app/app.config';
import { App } from './app/app';
import { GatewayList } from './app/gateway-list/gateway-list';

const ELEMENT_NAME = 'apicenter-gateway-list';

// A shell monta <apicenter-gateway-list> antes de injetar este main.js
const elementRequested =
  document.querySelector(ELEMENT_NAME) !== null ||
  new URLSearchParams(window.location.search).has('element');

async function defineElement(): Promise<void> {
  if (customElements.get(ELEMENT_NAME)) return;

  const application = await createApplication(appConfig);
  const element = createCustomElement(GatewayList, { injector: application.injector });

  customElements.define(ELEMENT_NAME, element);
}

async function start(): Promise<void> {
  if (elementRequested) {
    await defineElement();
    return;
  }

  await bootstrapApplication(App, appConfig);
}

void start().catch((error: unknown) => console.error(error));
