// Gera o aplicativo Android: npm run apk
//
// Não usa Gradle nem o Android Studio. Precisa de JDK 11+ e, no Ubuntu ou Debian:
//   apt-get install aapt apksigner zipalign dalvik-exchange zip
// As classes do Android vêm de ANDROID_JAR (o android.jar da API 34 de um SDK instalado) ou, sem ele, do Maven Central.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'build'), tools = join(here, '.tools');
const run = (cmd, args, cwd = root) => { try { return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }); } catch (e) { console.error(e.code === 'ENOENT' ? `Falta o programa ${cmd}. Veja o começo de android/build.mjs.` : `${cmd} falhou:\n${e.stdout ?? ''}${e.stderr ?? ''}`); process.exit(1); } };

const VER = '14-robolectric-10818077', NAME = `android-all-${VER}.jar`, SHA1 = '94b1490a891e9be559aa35c87cd8a0c163f32d83';
/** O Maven Central e o espelho oficial que o Google mantém dele. */
const HOSTS = ['https://repo1.maven.org/maven2', 'https://maven-central.storage-download.googleapis.com/maven2'];
function androidJar() {
  if (process.env.ANDROID_JAR) return process.env.ANDROID_JAR;
  const f = join(tools, NAME), good = (p) => existsSync(p) && createHash('sha1').update(readFileSync(p)).digest('hex') === SHA1; if (good(f)) return f;
  mkdirSync(tools, { recursive: true }); console.log('Baixando as classes do Android (131 MB, só na primeira vez)');
  for (const h of HOSTS) { try { execFileSync('curl', ['-fsSL', '-o', `${f}.part`, `${h}/org/robolectric/android-all/${VER}/${NAME}`], { stdio: 'inherit' }); if (good(`${f}.part`)) { renameSync(`${f}.part`, f); return f; } } catch { /* tenta o próximo */ } }
  console.error('Não foi possível baixar as classes do Android. Aponte ANDROID_JAR para o android.jar de um SDK instalado.'); process.exit(1);
}

const jar = androidJar(), version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
// O Android só instala por cima uma versão de número maior: ano, mês, dia e hora em UTC.
const code = new Date().toISOString().replace(/[-T]/g, '').slice(0, 10);
rmSync(out, { recursive: true, force: true }); for (const d of ['assets', 'classes', 'gen']) mkdirSync(join(out, d), { recursive: true });

console.log('Jogo'); run('npx', ['vite', 'build', '--mode', 'single']); copyFileSync(join(root, 'dist-single/index.html'), join(out, 'assets/index.html'));
console.log('Recursos'); run('aapt2', ['compile', '--dir', join(here, 'res'), '-o', join(out, 'res.zip')]);
run('aapt2', ['link', '-I', jar, '--manifest', join(here, 'AndroidManifest.xml'), '-A', join(out, 'assets'), '--version-code', code, '--version-name', version, '--java', join(out, 'gen'), '-o', join(out, 'base.apk'), join(out, 'res.zip')]);
console.log('Código'); const src = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? src(join(d, e.name)) : [join(d, e.name)]));
run('javac', ['--release', '8', '-Xlint:-options', '-encoding', 'UTF-8', '-classpath', jar, '-d', join(out, 'classes'), ...src(join(here, 'src')), ...src(join(out, 'gen'))]);
run('dalvik-exchange', ['--dex', '--min-sdk-version=24', `--output=${join(out, 'classes.dex')}`, join(out, 'classes')]); run('zip', ['-qj', join(out, 'base.apk'), join(out, 'classes.dex')]);
console.log('Assinatura'); const apk = join(out, 'PlanetReborn.apk'); run('zipalign', ['-p', '4', join(out, 'base.apk'), join(out, 'aligned.apk')]);
// Chave de desenvolvimento, com a senha pública de costume: serve para instalar direto no aparelho e atualizar por cima. Para uma loja, use KEYSTORE e KEYSTORE_PASS.
const ks = process.env.KEYSTORE ?? join(here, 'debug.keystore'); process.env.KEYSTORE_PASS ??= 'android';
run('apksigner', ['sign', '--ks', ks, '--ks-pass', 'env:KEYSTORE_PASS', '--min-sdk-version', '24', '--out', apk, join(out, 'aligned.apk')]);
run('apksigner', ['verify', '--min-sdk-version', '24', apk]);
console.log(`Pronto: ${apk} (versão ${version}, ${code}, ${(statSync(apk).size / 1048576).toFixed(1)} MB)`);
