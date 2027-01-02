# The phone's sound (unit B2): the module PhoneSoundModule.swift and the player Player.swift.
Pod::Spec.new do |s|
  s.name           = 'PhoneSound'
  s.version        = '1.0.0'
  s.summary        = 'The phone sound of the app'
  s.description    = 'The phone sound of the app: the audio session, the engine, the microphone and the player'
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

  s.source_files = "*.swift"
  s.vendored_frameworks = "vendor/SherpaOnnxC.xcframework"   # fetched by plugins/with-hark.js
end
