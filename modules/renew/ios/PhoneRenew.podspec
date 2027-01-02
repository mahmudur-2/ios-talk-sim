# The app renews its own screens: PhoneRenewModule.swift and Versions.swift.
# It asks only her own server, and takes only what bears the signature of the key on his PC. No cloud service, no account.
Pod::Spec.new do |s|
  s.name           = 'PhoneRenew'
  s.version        = '1.0.0'
  s.summary        = 'The app renews its own screens'
  s.description    = 'The program of the screens: the one of the install, or a newer one from her own server, signed, whole, and taken back by itself when it does not stand'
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
