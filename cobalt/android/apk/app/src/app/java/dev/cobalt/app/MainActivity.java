// Copyright 2017 The Cobalt Authors. All Rights Reserved.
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

package dev.cobalt.app;

import android.app.Activity;
import android.app.Service;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.PorterDuff;
import android.os.Build;
import android.os.Bundle;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup.LayoutParams;
import dev.cobalt.coat.ArtworkDownloaderDefault;
import dev.cobalt.coat.CobaltActivity;
import dev.cobalt.coat.CobaltService;
import dev.cobalt.coat.StarboardBridge;
import dev.cobalt.libraries.services.clientloginfo.ClientLogInfoModule;
import dev.cobalt.util.Holder;

/**
 * Main Activity for the "Cobalt on Android TV" app.
 *
 * <p>The real work is done in the abstract base class. This class is really just some factory
 * methods to "inject" things that can be customized.
 */
public class MainActivity extends CobaltActivity {

  @Override
  protected StarboardBridge createStarboardBridge(String[] args, String startDeepLink) {
    Holder<Activity> activityHolder = new Holder<>();
    Holder<Service> serviceHolder = new Holder<>();
    StarboardBridge bridge =
        new StarboardBridge(
            getApplicationContext(),
            activityHolder,
            serviceHolder,
            new ArtworkDownloaderDefault(),
            args,
            startDeepLink);

    CobaltService.Factory clientLogInfoFactory =
        new ClientLogInfoModule().provideFactory(getApplicationContext());
    bridge.registerCobaltService(clientLogInfoFactory);

    return bridge;
  }

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    if ("BRAVIA 4K VH2".equals(Build.MODEL)) {
      getWindow().getDecorView().post(this::addBraviaDisplayLayer);
    }
  }

  // The VH2 can map its 1080p UI bounds directly onto the 4K video plane,
  // leaving HDR playback in the top-left quarter. A transparent 4K buffer
  // selects the full-panel mapping without changing the video decoder.
  private void addBraviaDisplayLayer() {
    if (isFinishing() || isDestroyed()) {
      return;
    }

    SurfaceView layer = new SurfaceView(this);
    layer.setZOrderMediaOverlay(true);
    layer.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    SurfaceHolder holder = layer.getHolder();
    holder.setFormat(PixelFormat.TRANSLUCENT);
    holder.setFixedSize(3840, 2160);
    holder.addCallback(
        new SurfaceHolder.Callback() {
          @Override
          public void surfaceCreated(SurfaceHolder surface) {}

          @Override
          public void surfaceDestroyed(SurfaceHolder surface) {}

          @Override
          public void surfaceChanged(SurfaceHolder surface, int format, int width, int height) {
            Canvas canvas = surface.lockCanvas();
            if (canvas == null) {
              return;
            }
            try {
              canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
            } finally {
              surface.unlockCanvasAndPost(canvas);
            }
          }
        });
    addContentView(layer, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
  }
}
