# What her hands made, shown inside the app: a page (WKWebView, locked) and a file (Apple's own viewer).
# Apple's WebKit and QuickLook alone; nothing is loaded from anywhere.
Pod::Spec.new do |s|
  s.name           = 'PhonePage'
  s.version        = '1.0.0'
  s.summary        = 'What her hands made, shown inside the app'
  s.description    = 'A page of hers in a view that loads nothing and leads nowhere, and a file of hers in the viewer of iOS'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.swift"
end
