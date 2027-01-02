# Apple's own pickers for what he gives her: a photo (PHPickerViewController, no photo library permission), the camera, a file.
# It keeps nothing on the phone and makes no network call; Picture.swift makes a picture small, and takes out the place where it was taken.
Pod::Spec.new do |s|
  s.name           = 'PhoneMedia'
  s.version        = '1.0.0'
  s.summary        = 'Native iOS pickers for the app: a photo, the camera, a file'
  s.description    = 'Presents the pickers of iOS and returns what he chose as base64 in memory'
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
