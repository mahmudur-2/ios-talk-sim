# Two doors of the iPhone that only he opens: PhoneHandModule.swift.
Pod::Spec.new do |s|
  s.name           = 'PhoneHand'
  s.version        = '1.0.0'
  s.summary        = 'His calendar and a draft in Messages'
  s.description    = 'Reads the calendar when he asks for it, and opens a draft in Messages that he sends himself'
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
