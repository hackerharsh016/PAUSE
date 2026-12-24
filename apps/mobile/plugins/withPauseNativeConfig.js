const {
  withAndroidManifest,
  withAppBuildGradle,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const TARGETED_REMOTE_PACKAGES = [
  'com.anydesk.anydeskandroid',
  'com.teamviewer.quicksupport.market',
  'com.teamviewer.teamviewer.market.mobile',
  'com.carriez.flutter_hbb',
  'com.google.chromeremotedesktop',
];

const KNOWN_UPI_PACKAGES = [
  'com.google.android.apps.nbu.paisa.user',
  'com.phonepe.app',
  'net.one97.paytm',
  'in.org.npci.upiapp',
];

/**
 * Reproducible Expo config plugin (CNG-safe — survives `expo prebuild`).
 * Declares ONLY scoped <queries> and optional READ_PHONE_STATE.
 * Never adds QUERY_ALL_PACKAGES, READ_SMS, READ_CALL_LOG, or AccessibilityService.
 */
function withPauseNativeConfig(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    // Ensure optional READ_PHONE_STATE and PACKAGE_USAGE_STATS are declared so
    // Android lists PAUSE Safe Pay in Settings -> Usage access.
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const hasPhonePerm = manifest['uses-permission'].some(
      (item) => item?.$?.['android:name'] === 'android.permission.READ_PHONE_STATE',
    );
    if (!hasPhonePerm) {
      manifest['uses-permission'].push({
        $: { 'android:name': 'android.permission.READ_PHONE_STATE' },
      });
    }
    const hasUsagePerm = manifest['uses-permission'].some(
      (item) => item?.$?.['android:name'] === 'android.permission.PACKAGE_USAGE_STATS',
    );
    if (!hasUsagePerm) {
      manifest['uses-permission'].push({
        $: {
          'android:name': 'android.permission.PACKAGE_USAGE_STATS',
          'tools:ignore': 'ProtectedPermissions',
        },
      });
    }

    // Ensure scoped <queries> block exists
    manifest.queries = manifest.queries || [];
    if (manifest.queries.length === 0) {
      manifest.queries.push({ intent: [], package: [] });
    }
    const q = manifest.queries[0];
    q.intent = q.intent || [];
    q.package = q.package || [];

    const hasUpiIntent = q.intent.some((it) => {
      const action = it?.action?.[0]?.$?.['android:name'];
      const data = it?.data?.[0]?.$;
      return (
        action === 'android.intent.action.VIEW' &&
        data?.['android:scheme'] === 'upi' &&
        data?.['android:host'] === 'pay'
      );
    });
    if (!hasUpiIntent) {
      q.intent.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        data: [{ $: { 'android:scheme': 'upi', 'android:host': 'pay' } }],
      });
    }

    for (const pkg of [...KNOWN_UPI_PACKAGES, ...TARGETED_REMOTE_PACKAGES]) {
      const exists = q.package.some((p) => p?.$?.['android:name'] === pkg);
      if (!exists) {
        q.package.push({ $: { 'android:name': pkg } });
      }
    }

    return cfg;
  });
}

function withWindowsCmakePathFix(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      const anchor = 'buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL",';
      const idx = contents.indexOf(anchor);
      if (idx !== -1) {
        const lineEnd = contents.indexOf('\n', idx);
        const snippet = [
          '',
          '        externalNativeBuild {',
          '            cmake {',
          '                arguments "-DCMAKE_OBJECT_PATH_MAX=250"',
          '            }',
          '        }',
        ].join('\n');
        contents = contents.slice(0, lineEnd) + snippet + contents.slice(lineEnd);
      }
    } else {
      contents = contents
        .replace('-DCMAKE_OBJECT_PATH_MAX=128', '-DCMAKE_OBJECT_PATH_MAX=250')
        .replace('-DCMAKE_OBJECT_PATH_MAX=220', '-DCMAKE_OBJECT_PATH_MAX=250');
    }

    if (!contents.includes('buildStagingDirectory')) {
      const androidAnchor = "namespace 'com.pause.safepay.dev'";
      const aIdx = contents.indexOf(androidAnchor);
      if (aIdx !== -1) {
        const aEnd = contents.indexOf('\n', aIdx);
        const stageSnippet = [
          '',
          '    externalNativeBuild {',
          '        cmake {',
          '            buildStagingDirectory = file("${rootDir}/../../../.cxx")',
          '        }',
          '    }',
        ].join('\n');
        contents = contents.slice(0, aEnd) + stageSnippet + contents.slice(aEnd);
      }
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withWindowsSubprojectCmakeFix(config) {
  return withProjectBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('PAUSE Windows CMake subproject path fix')) {
      const hook = [
        '',
        '// PAUSE Windows CMake subproject path fix (avoids 260-char Ninja mkdir failure)',
        'subprojects { sub ->',
        '  if (sub.name != "app") {',
        '    sub.plugins.withId("com.android.library") {',
        '      def androidExt = sub.extensions.findByName("android")',
        '      if (androidExt != null) {',
        '        androidExt.externalNativeBuild {',
        '          cmake {',
        '            buildStagingDirectory = new File(rootProject.projectDir, "../../.cxx/${sub.name}")',
        '          }',
        '        }',
        '        androidExt.defaultConfig {',
        '          externalNativeBuild {',
        '            cmake {',
        '              arguments "-DCMAKE_OBJECT_PATH_MAX=250"',
        '            }',
        '          }',
        '        }',
        '      }',
        '    }',
        '  }',
        '}',
      ].join('\n');
      contents = contents + hook + '\n';
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = function withPausePlugins(config) {
  return withWindowsSubprojectCmakeFix(
    withWindowsCmakePathFix(withPauseNativeConfig(config)),
  );
};
