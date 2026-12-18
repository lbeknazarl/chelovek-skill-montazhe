// Булуттагы сессия: интернет прокси аркылуу гана. Remotion браузерди «прокси жок» деп ачат, ошондо шрифттер
// (fonts.gstatic.com) жүктөлбөй калат. Прокси бар болсо, браузерди ошол прокси менен ачкан кичине скрипт түзөбүз.
// Прокси жок жерде (кадимки компьютер) эч нерсе өзгөрбөйт.
import {Config} from '@remotion/cli/config';
import fs from 'fs';
import os from 'os';
import path from 'path';

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const chrome = process.env.MONTAJ_CHROME || '/opt/pw-browsers/chromium_headless_shell';
if (proxy && fs.existsSync(chrome)) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'montaj-chrome-'));
	const sh = path.join(dir, 'chrome-proxy.sh');
	fs.writeFileSync(
		sh,
		`#!/bin/sh
for arg do
  shift
  case "$arg" in
    --no-proxy-server|--proxy-server=*|--proxy-bypass-list=*) ;;
    *) set -- "$@" "$arg" ;;
  esac
done
exec "${chrome}" --proxy-server="\${HTTPS_PROXY:-$https_proxy}" "$@"
`,
		{mode: 0o755},
	);
	Config.setBrowserExecutable(sh);
}
