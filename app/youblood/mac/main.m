#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

// A separate origin and data store from the original Bloodify application.
// Serve the web player over HTTPS so YouTube receives its embedding origin.
static NSString *const Home = @"https://youblood.benclawbot.chatgpt.site/";
@interface App : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate>
@property(nonatomic, strong) NSWindow *window;
@property(nonatomic, strong) WKWebView *web;
@end

@implementation App
- (void)openPlayer {
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:Home]];
    [request setValue:[NSString stringWithFormat:@"https://%@/", NSBundle.mainBundle.bundleIdentifier]
        forHTTPHeaderField:@"Referer"];
    [self.web loadRequest:request];
}
- (void)reload:(id)sender { [self openPlayer]; }
- (void)applicationDidFinishLaunching:(NSNotification *)note {
    NSMenu *bar = [NSMenu new];
    NSMenu *appMenu = [NSMenu new];
    [bar addItemWithTitle:@"YouBlood" action:nil keyEquivalent:@""].submenu = appMenu;
    [appMenu addItemWithTitle:@"About YouBlood" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [appMenu addItemWithTitle:@"Reload" action:@selector(reload:) keyEquivalent:@"r"].target = self;
    [appMenu addItemWithTitle:@"Hide YouBlood" action:@selector(hide:) keyEquivalent:@"h"];
    [appMenu addItemWithTitle:@"Quit YouBlood" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *edit = [[NSMenu alloc] initWithTitle:@"Edit"];
    [bar addItemWithTitle:@"Edit" action:nil keyEquivalent:@""].submenu = edit;
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSApp.mainMenu = bar;
    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,1240,810)
        styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.releasedWhenClosed = NO;
    self.window.title = @"YouBlood";
    self.window.minSize = NSMakeSize(460,480);
    self.window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
    cfg.preferences.elementFullscreenEnabled = YES;
    self.web = [[WKWebView alloc] initWithFrame:self.window.contentView.bounds configuration:cfg];
    self.web.navigationDelegate = self;
    self.web.UIDelegate = self;
    self.window.contentView = self.web;
    [self.window center];
    [self.window setFrameAutosaveName:@"YouBlood"];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [self openPlayer];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app { return YES; }

- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
 decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *url = action.request.URL;
    BOOL https = [url.scheme.lowercaseString isEqualToString:@"https"];
    BOOL internal = https && [url.host.lowercaseString isEqualToString:[NSURL URLWithString:Home].host] && !url.port;
    if (action.targetFrame && (!action.targetFrame.isMainFrame || internal)) {
        decision(WKNavigationActionPolicyAllow);
        return;
    }
    if (https && action.navigationType == WKNavigationTypeLinkActivated)
        [NSWorkspace.sharedWorkspace openURL:url];
    decision(WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web runOpenPanelWithParameters:(WKOpenPanelParameters *)parameters
 initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSArray<NSURL *> *))done {
    if (!frame.isMainFrame) { done(nil); return; }
    NSOpenPanel *panel = NSOpenPanel.openPanel;
    panel.canChooseDirectories = NO;
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection;
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result) {
        done(result == NSModalResponseOK ? panel.URLs : nil);
    }];
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled) return;
    NSAlert *alert = [NSAlert alertWithError:error];
    alert.messageText = @"Couldn’t load YouBlood";
    alert.informativeText = @"Check your connection, then press Command-R to reload.";
    [alert beginSheetModalForWindow:self.window completionHandler:nil];
}
@end
int main(void) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) App *delegate = [App new];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
