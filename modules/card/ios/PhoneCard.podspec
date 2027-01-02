# Her card on the lock screen while they talk: PhoneCardModule.swift and HerTalk.swift.
Pod::Spec.new do |s|
  s.name           = 'PhoneCard'
  s.version        = '1.0.0'
  s.summary        = 'Her card on the lock screen'
  s.description    = 'Lays her card on the lock screen while they talk, gives it each new picture, and takes it away'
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
