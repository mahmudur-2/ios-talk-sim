# Native theme storage (UserDefaults, synchronous) and UIVisualEffectView glass blur for the app.
# Talks only to local iOS UIKit / UserDefaults APIs; zero network access.
Pod::Spec.new do |s|
  s.name           = 'PhoneLook'
  s.version        = '1.0.0'
  s.summary        = 'Native synchronous theme store and glass blur view for the app'
  s.description    = 'Synchronous UserDefaults theme persistence for no-flash startup and UIVisualEffectView glass blur'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.swift"
end
