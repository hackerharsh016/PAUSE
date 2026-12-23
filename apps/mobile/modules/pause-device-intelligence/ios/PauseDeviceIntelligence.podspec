Pod::Spec.new do |s|
  s.name           = 'PauseDeviceIntelligence'
  s.version        = '0.1.0'
  s.summary        = 'PAUSE reduced iOS capability probe stub (Task 01)'
  s.description    = 'Returns explicit unavailable/unsupported reasons for cross-app signals on iOS.'
  s.author         = 'PAUSE Team'
  s.homepage       = 'https://example.invalid/pause'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.{h,m,swift}'
end
