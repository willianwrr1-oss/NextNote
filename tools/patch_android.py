#!/usr/bin/env python3
"""Ajusta o projeto Android gerado pelo `npx cap add android` e copia os arquivos de android-overrides/."""
import json, os, re, shutil, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AND = os.path.join(ROOT, 'android')
OVR = os.path.join(ROOT, 'android-overrides')
info = json.load(open(os.path.join(ROOT, '.build-info.json')))
pkg = json.load(open(os.path.join(ROOT, 'package.json')))
version_code = int(info['build'])
version_name = info.get('version') or pkg['version']


def read(p):
    return open(p, encoding='utf-8').read()


def write(p, s):
    open(p, 'w', encoding='utf-8').write(s)


# 1) imagens de abertura geradas pelo Capacitor: removidas, a nossa é o drawable/splash.xml
for f in glob.glob(os.path.join(AND, 'app/src/main/res/drawable*/splash.png')):
    os.remove(f)

# ícone padrão do Capacitor: remove as versões que ganhariam do nosso ícone
for f in ['app/src/main/res/drawable-v24/ic_launcher_foreground.xml', 'app/src/main/res/drawable/ic_launcher_background.xml']:
    p = os.path.join(AND, f)
    if os.path.exists(p):
        os.remove(p)

# 2) copia arquivos próprios por cima do projeto gerado
for base, _, files in os.walk(OVR):
    for fn in files:
        src = os.path.join(base, fn)
        dst = os.path.join(AND, os.path.relpath(src, OVR))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)

# 2b) arquivos da atualização dentro do app: criados aqui se não vieram em android-overrides
#     (assim o build não quebra caso um arquivo novo não tenha sido enviado ao repositório)
_pkgdir = os.path.join(AND, 'app/src/main/java/com/willian/nextnote')
os.makedirs(_pkgdir, exist_ok=True)
_xmldir = os.path.join(AND, 'app/src/main/res/xml')
os.makedirs(_xmldir, exist_ok=True)
if not os.path.exists(os.path.join(_xmldir, 'nn_update_paths.xml')):
    write(os.path.join(_xmldir, 'nn_update_paths.xml'),
          '<?xml version="1.0" encoding="utf-8"?>\n<paths>\n    <cache-path name="update" path="update/" />\n</paths>\n')
if not os.path.exists(os.path.join(_pkgdir, 'UpdateFileProvider.java')):
    write(os.path.join(_pkgdir, 'UpdateFileProvider.java'),
          'package com.willian.nextnote;\n\nimport androidx.core.content.FileProvider;\n\npublic class UpdateFileProvider extends FileProvider {\n}\n')

# 2c) formas dos widgets: fundos com cantos de vários raios e bordas de 1 a 3 dp (a cor é aplicada pelo código)
_drw = os.path.join(AND, 'app/src/main/res/drawable')
os.makedirs(_drw, exist_ok=True)
for _i, _r in enumerate([0, 10, 16, 22, 32]):
    write(os.path.join(_drw, 'wd_bg_r%d.xml' % _i),
          '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n'
          '    <solid android:color="#FFFFFF" />\n    <corners android:radius="%ddp" />\n</shape>\n' % _r)
    for _w in (1, 2, 3):
        write(os.path.join(_drw, 'wd_bd_r%d_w%d.xml' % (_i, _w)),
              '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n'
              '    <stroke android:width="%ddp" android:color="#FFFFFF" />\n    <corners android:radius="%ddp" />\n</shape>\n' % (_w, _r))

# 3) minSdk 29 (Android 10)
vg = os.path.join(AND, 'variables.gradle')
s = read(vg)
s = re.sub(r'minSdkVersion\s*=\s*\d+', 'minSdkVersion = 29', s)
write(vg, s)

# 4) app/build.gradle: versão, assinatura fixa e dependências
bg = os.path.join(AND, 'app/build.gradle')
s = read(bg)
s = re.sub(r'versionCode\s+\d+', 'versionCode %d' % version_code, s)
s = re.sub(r'versionName\s+"[^"]*"', 'versionName "%s"' % version_name, s)
if 'signingConfigs' not in s:
    sign = '''
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
            storeType 'pkcs12'
        }
    }
'''
    s = re.sub(r'(android\s*\{)', r'\1' + sign.replace('\\', '\\\\'), s, count=1)
deps = '''    implementation "androidx.work:work-runtime:2.9.1"
    implementation "androidx.documentfile:documentfile:1.0.1"
    implementation "com.google.mlkit:digital-ink-recognition:18.1.0"
'''
if 'work-runtime' not in s:
    s = re.sub(r'(dependencies\s*\{)', r'\1\n' + deps, s, count=1)
write(bg, s)

# 5) AndroidManifest.xml
mp = os.path.join(AND, 'app/src/main/AndroidManifest.xml')
s = read(mp)
perms = '''
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <queries>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
    </queries>
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
'''
s = re.sub(r'<uses-permission android:name="android.permission.INTERNET"\s*/>\s*', '', s)
s = s.replace('</manifest>', perms + '</manifest>')


def provider(cls, res, label):
    return '''
        <receiver android:name=".%s" android:exported="true" android:label="@string/%s">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="android.intent.action.DATE_CHANGED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/%s" />
        </receiver>''' % (cls, label, res)


extra = ''.join([
    provider('AgendaWidget', 'widget_agenda', 'nn_lbl_agenda'),
    provider('UpcomingWidget', 'widget_upcoming', 'nn_lbl_upcoming'),
    provider('MonthWidget', 'widget_month', 'nn_lbl_month'),
    provider('NotebooksWidget', 'widget_notebooks', 'nn_lbl_notebooks'),
    provider('QuickWidget', 'widget_quick', 'nn_lbl_quick'),
]) + '''
        <provider android:name=".UpdateFileProvider" android:authorities="${applicationId}.updates" android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/nn_update_paths" />
        </provider>
        <receiver android:name=".ReminderReceiver" android:exported="false" />
        <receiver android:name=".ActionReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
        <service android:name=".ListService" android:permission="android.permission.BIND_REMOTEVIEWS" android:exported="false" />
        <service android:name=".MonthService" android:permission="android.permission.BIND_REMOTEVIEWS" android:exported="false" />
        <activity android:name=".WidgetConfigActivity" android:exported="true" android:theme="@android:style/Theme.DeviceDefault.Light.NoActionBar">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
            </intent-filter>
        </activity>
'''
s = s.replace('</application>', extra + '    </application>')
# gira com o aparelho e aceita redimensionar janela (tablet)
s = re.sub(r'(<activity\b[^>]*?android:name="[^"]*MainActivity")', r'\1 android:resizeableActivity="true" android:screenOrientation="fullUser"', s, count=1)
s = s.replace('android:allowBackup="true"', 'android:allowBackup="true" android:largeHeap="true"', 1)
write(mp, s)
print('versionCode', version_code, 'versionName', version_name)
