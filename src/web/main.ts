import { App } from '../ui/app.ts';
import { title } from '../ui/title.ts';

void new App(document.getElementById('app')!, null).boot(title);
