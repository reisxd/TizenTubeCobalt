// Copyright 2020 The Cobalt Authors. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// clang-format off
#include "starboard/player.h"
// clang-format on

#include <algorithm>

#include "starboard/configuration.h"
#include "starboard/shared/starboard/media/media_util.h"
#include "starboard/shared/starboard/player/filter/player_components.h"
#include "sys/system_properties.h"

namespace {

// Opt-in switch (default off) to prefer decode-to-texture over punch-out for
// the main SDR player. Punch-out renders video on a hardware overlay that
// screen capture (MediaProjection, screenshots) cannot see, so ambient /
// bias-lighting apps only get a black frame during playback. With this set,
// the video is composited into the app surface and becomes capturable, at
// some GPU cost. Enable with:
//   adb shell setprop debug.cobalt.decode_to_texture 1
bool PreferDecodeToTexture() {
  char value[PROP_VALUE_MAX] = {0};
  return __system_property_get("debug.cobalt.decode_to_texture", value) > 0 &&
         value[0] == '1';
}

}  // namespace

SbPlayerOutputMode SbPlayerGetPreferredOutputMode(
    const SbPlayerCreationParam* creation_param) {
  using ::starboard::PlayerComponents;

  if (!creation_param) {
    SB_LOG(ERROR) << "creation_param cannot be NULL";
    return kSbPlayerOutputModeInvalid;
  }

  const SbMediaAudioStreamInfo& audio_stream_info =
      creation_param->audio_stream_info;
  const SbMediaVideoStreamInfo& video_stream_info =
      creation_param->video_stream_info;

  if (audio_stream_info.codec != kSbMediaAudioCodecNone &&
      !audio_stream_info.mime) {
    SB_LOG(ERROR) << "creation_param->audio_stream_info.mime cannot be NULL";
    return kSbPlayerOutputModeInvalid;
  }

  if (video_stream_info.codec != kSbMediaVideoCodecNone &&
      !video_stream_info.mime) {
    SB_LOG(ERROR) << "creation_param->video_stream_info.mime cannot be NULL";
    return kSbPlayerOutputModeInvalid;
  }

  if (video_stream_info.codec != kSbMediaVideoCodecNone &&
      !video_stream_info.max_video_capabilities) {
    SB_LOG(ERROR) << "creation_param->video_stream_info.max_video_capabilities"
                  << " cannot be NULL";
    return kSbPlayerOutputModeInvalid;
  }

  auto codec = video_stream_info.codec;
  auto drm_system = creation_param->drm_system;
  auto max_video_capabilities = video_stream_info.max_video_capabilities;

  bool is_sdr = true;
  if (codec != kSbMediaVideoCodecNone) {
    const auto& color_metadata = video_stream_info.color_metadata;
    is_sdr = starboard::IsSDRVideo(
        color_metadata.bits_per_channel, color_metadata.primaries,
        color_metadata.transfer, color_metadata.matrix);
  }

  if (max_video_capabilities && strlen(max_video_capabilities) > 0) {
    if (!is_sdr) {
      SB_LOG(INFO)
          << "Returning kSbPlayerOutputModeInvalid as HDR videos are not "
             "supported for secondary player.";
      return kSbPlayerOutputModeInvalid;
    }
    // Sub players prefer "decode-to-texture" on Android.
    // If decode-to-texture is supported, use decode-to-texture.
    if (PlayerComponents::Factory::OutputModeSupported(
            kSbPlayerOutputModeDecodeToTexture, codec, drm_system)) {
      return kSbPlayerOutputModeDecodeToTexture;
    }
    // Fall back to punch-out mode if supported (e.g., for Widevine L1 DRM).
    if (PlayerComponents::Factory::OutputModeSupported(
            kSbPlayerOutputModePunchOut, codec, drm_system)) {
      SB_LOG(INFO) << "Falling back to punch out mode";
      return kSbPlayerOutputModePunchOut;
    }
    return kSbPlayerOutputModeInvalid;
  }

  SbPlayerOutputMode output_modes_to_check[2] = {kSbPlayerOutputModeInvalid,
                                                 kSbPlayerOutputModeInvalid};
  int number_of_output_modes_to_check = 2;

  if (is_sdr) {
    if (creation_param->output_mode == kSbPlayerOutputModeDecodeToTexture ||
        PreferDecodeToTexture()) {
      output_modes_to_check[0] = kSbPlayerOutputModeDecodeToTexture;
      output_modes_to_check[1] = kSbPlayerOutputModePunchOut;
    } else {
      output_modes_to_check[0] = kSbPlayerOutputModePunchOut;
      output_modes_to_check[1] = kSbPlayerOutputModeDecodeToTexture;
    }
  } else {
    // HDR videos require "punch-out".
    output_modes_to_check[0] = kSbPlayerOutputModePunchOut;
    number_of_output_modes_to_check = 1;
  }

  for (int i = 0; i < number_of_output_modes_to_check; ++i) {
    if (PlayerComponents::Factory::OutputModeSupported(output_modes_to_check[i],
                                                       codec, drm_system)) {
      return output_modes_to_check[i];
    }
  }

  SB_LOG(WARNING) << "creation_param->video_stream_info.codec ("
                  << video_stream_info.codec << ") is not supported";
  return kSbPlayerOutputModeInvalid;
}
