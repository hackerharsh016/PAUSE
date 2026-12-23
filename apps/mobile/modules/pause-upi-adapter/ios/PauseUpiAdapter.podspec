Pod::Spec.new do |s|
  s.name           = 'PauseUpiAdapter'
  s.version        = '0.1.0'
  s.summary        = 'PAUSE iOS UPI URL scheme feasibility stub (Task 01)'
  s.description    = 'Returns explicit unsupported/gated status on iOS until URL schemes are verified.'
  s.author         = 'PAUSE Team'
  s.homepage       = 'https://example.invalid/pause'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.{h,m,swift}'
end
