package com.luckofthedeal.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Draw edge-to-edge on every Android version, not just 15+ (where
        // targetSdk 35+ forces it). Play Console flags apps that only get
        // edge-to-edge on 15+ ("Edge-to-edge may not display for all users").
        // Capacitor's built-in SystemBars plugin then handles the insets:
        // it either passes them to the page's env(safe-area-inset-*) CSS
        // (WebView 140+, since index.html sets viewport-fit=cover) or pads
        // the WebView natively on older WebViews, so nothing sits under the
        // status bar or gesture bar. Must run before super.onCreate, which
        // sets the content view.
        //
        // EdgeToEdge.enable() creates the window's decor view, which locks in
        // whatever theme is current. That's still the splash launch theme
        // here (BridgeActivity only switches to AppTheme.NoActionBar inside
        // super.onCreate), and the splash theme has an action bar, so without
        // this setTheme a teal "Luck..." title bar appeared over the page.
        setTheme(R.style.AppTheme_NoActionBar);
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }
}
