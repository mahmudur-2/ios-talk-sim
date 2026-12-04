# A press from outside (unit B5): the module PhoneOutsideModule.swift. The App Intent "Talk" lives in the app's own target
# (plugins/TalkIntent.swift) and calls OutsidePress.came() from here.
Pod::Spec.new do |s|
  s.name           = 'PhoneOutside'
  s.version        = '1.0.0'
  s.summary        = 'A press from outside the app'
  s.description    = 'A press from outside the app: the mark that the App Intent sets, handed to JavaScript'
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
