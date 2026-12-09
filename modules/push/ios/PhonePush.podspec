# Native APNs push notifications for the app: PhonePushModule and PhonePushSubscriber.
# Talks only with Apple's UserNotifications and UIApplication APNs APIs; sends nothing to any third-party push relay.
Pod::Spec.new do |s|
  s.name           = 'PhonePush'
  s.version        = '1.0.0'
  s.summary        = 'Native APNs push notifications for the app'
  s.description    = 'Native APNs push notifications: permission, APNs device token via ExpoAppDelegateSubscriber, and foreground/tap notice delivery'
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
