# The phone's sound (unit B2). For now it holds only the spike (SoundSpike.swift).
Pod::Spec.new do |s|
  s.name           = 'PhoneSound'
  s.version        = '1.0.0'
  s.summary        = 'The phone sound of the app'
  s.description    = 'The phone sound of the app: for now only the spike of the audio session'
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
