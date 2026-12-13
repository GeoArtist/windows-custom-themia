#[cfg(windows)]
mod platform {
    use std::cell::RefCell;
    use std::collections::BTreeSet;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::time::{Duration, Instant};
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{
        GetLastError, BOOL, COLORREF, ERROR_ALREADY_EXISTS, HINSTANCE, HWND, LPARAM, LRESULT,
        POINT, WPARAM,
    };
    use windows::Win32::Graphics::Gdi::{
        CreateBitmap, DeleteObject, EnumFontFamiliesExW, GetDC, GetPixel, GetStockObject,
        ReleaseDC, BLACK_BRUSH, DEFAULT_CHARSET, ENUMLOGFONTEXW, HBITMAP, HBRUSH, LOGFONTW,
        TEXTMETRICW,
    };
    use windows::Win32::System::Registry::{
        RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY,
        HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE, REG_SZ,
    };
    use windows::Win32::System::Threading::CreateMutexW;
    use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateIconIndirect, CreateWindowExW, DefWindowProcW, DestroyIcon, DestroyWindow,
        DispatchMessageW, FindWindowW, GetCursorPos, GetMessageW, GetSystemMetrics,
        GetWindowLongPtrW, LoadCursorW, PostQuitMessage, RegisterClassW, SetCursor,
        SetForegroundWindow, SetLayeredWindowAttributes, SetWindowLongPtrW, SetWindowPos,
        ShowWindow, TranslateMessage, GWL_EXSTYLE, HCURSOR, HICON, HWND_BOTTOM, HWND_NOTOPMOST,
        HWND_TOPMOST, ICONINFO, IDC_CROSS, LWA_ALPHA, MSG, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
        SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE, SWP_NOZORDER, SW_HIDE, SW_RESTORE, SW_SHOW, WINDOWPOS, WM_KEYDOWN,
        WM_LBUTTONDOWN, WM_MOUSEMOVE, WM_NCDESTROY, WM_RBUTTONDOWN, WM_SETCURSOR,
        WM_WINDOWPOSCHANGING, WNDCLASSW, WS_EX_APPWINDOW, WS_EX_LAYERED, WS_EX_TOOLWINDOW,
        WS_EX_TOPMOST, WS_POPUP, WS_VISIBLE,
    };

    const DESKTOP_SUBCLASS_ID: usize = 0x5448_454D;

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(Some(0)).collect()
    }

    unsafe extern "system" fn desktop_bottom_subclass(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
        uid: usize,
        _ref_data: usize,
    ) -> LRESULT {
        if msg == WM_NCDESTROY {
            let _ = RemoveWindowSubclass(hwnd, Some(desktop_bottom_subclass), uid);
            return DefSubclassProc(hwnd, msg, wparam, lparam);
        }
        if msg == WM_WINDOWPOSCHANGING && lparam.0 != 0 {
            let wp = &mut *(lparam.0 as *mut WINDOWPOS);
            wp.hwndInsertAfter = HWND_BOTTOM;
        }
        DefSubclassProc(hwnd, msg, wparam, lparam)
    }

    /// Removes our custom Win32 subclass safely before destroying a window.
    pub fn cleanup_widget_window(raw_hwnd: isize) {
        unsafe {
            let hwnd = HWND(raw_hwnd as *mut core::ffi::c_void);
            let _ = RemoveWindowSubclass(hwnd, Some(desktop_bottom_subclass), DESKTOP_SUBCLASS_ID);
        }
    }

    /// Configures a widget window's taskbar visibility and Z-order pinning on Windows.
    /// pin_mode: "desktop" | "normal" | "always_on_top"
    /// In edit_mode, temporarily releases HWND_BOTTOM so dragging works smoothly on any monitor.
    pub fn apply_widget_window_mode(raw_hwnd: isize, pin_mode: &str, edit_mode: bool) {
        unsafe {
            let hwnd = HWND(raw_hwnd as *mut core::ffi::c_void);

            // Hide from taskbar & Alt+Tab without cross-process owner deadlocks
            let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let new_ex_style =
                (ex_style | WS_EX_TOOLWINDOW.0 as isize) & !(WS_EX_APPWINDOW.0 as isize);
            if new_ex_style != ex_style {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex_style);
                let _ = SetWindowPos(
                    hwnd,
                    HWND::default(),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            }

            // Always remove previous subclass before applying mode
            let _ = RemoveWindowSubclass(hwnd, Some(desktop_bottom_subclass), DESKTOP_SUBCLASS_ID);

            if edit_mode {
                // While editing/dragging, keep window freely movable without bottom lock
                let _ = SetWindowPos(
                    hwnd,
                    HWND_NOTOPMOST,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                );
                return;
            }

            match pin_mode {
                "desktop" => {
                    let _ = SetWindowSubclass(
                        hwnd,
                        Some(desktop_bottom_subclass),
                        DESKTOP_SUBCLASS_ID,
                        0,
                    );
                    let _ = SetWindowPos(
                        hwnd,
                        HWND_BOTTOM,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                    );
                }
                "always_on_top" => {
                    let _ = SetWindowPos(
                        hwnd,
                        HWND_TOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                    );
                }
                _ => {
                    let _ = SetWindowPos(
                        hwnd,
                        HWND_NOTOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                    );
                }
            }
        }
    }

    unsafe extern "system" fn enum_font_callback(
        lpelfe: *const LOGFONTW,
        _lpntme: *const TEXTMETRICW,
        _font_type: u32,
        lparam: LPARAM,
    ) -> i32 {
        if lpelfe.is_null() || lparam.0 == 0 {
            return 1;
        }
        let elf = &*(lpelfe as *const ENUMLOGFONTEXW);
        let raw_name = &elf.elfLogFont.lfFaceName;
        let len = raw_name
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(raw_name.len());
        if let Ok(name) = String::from_utf16(&raw_name[..len]) {
            let trimmed = name.trim();
            if !trimmed.is_empty() && !trimmed.starts_with('@') {
                let set = &mut *(lparam.0 as *mut BTreeSet<String>);
                set.insert(trimmed.to_string());
            }
        }
        1
    }

    pub fn list_installed_fonts() -> Vec<String> {
        let mut set: BTreeSet<String> = BTreeSet::new();
        for bundled in [
            "JetBrains Mono",
            "IBM Plex Mono",
            "Share Tech Mono",
            "Space Mono",
        ] {
            set.insert(bundled.to_string());
        }

        unsafe {
            let hdc = GetDC(HWND(std::ptr::null_mut()));
            if !hdc.0.is_null() {
                let mut lf: LOGFONTW = std::mem::zeroed();
                lf.lfCharSet = DEFAULT_CHARSET;
                let lparam = LPARAM(&mut set as *mut BTreeSet<String> as isize);
                EnumFontFamiliesExW(hdc, &lf, Some(enum_font_callback), lparam, 0);
                ReleaseDC(HWND(std::ptr::null_mut()), hdc);
            }
        }
        set.into_iter().collect()
    }

    pub fn acquire_single_instance_lock() -> bool {
        unsafe {
            let name = to_wide("Local\\CustomThemiaSingleInstanceMutex");
            let handle = CreateMutexW(None, false, PCWSTR(name.as_ptr()));
            if handle.is_err() {
                return true;
            }
            if GetLastError() == ERROR_ALREADY_EXISTS {
                let title = to_wide("Custom Themia — Ustawienia");
                if let Ok(hwnd) = FindWindowW(PCWSTR::null(), PCWSTR(title.as_ptr())) {
                    if !hwnd.0.is_null() {
                        let _ = ShowWindow(hwnd, SW_RESTORE);
                        let _ = SetForegroundWindow(hwnd);
                    }
                }
                return false;
            }
            let _ = handle;
            true
        }
    }

    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const APP_VALUE: &str = "CustomThemia";

    pub fn get_autostart() -> bool {
        unsafe {
            let subkey = to_wide(RUN_KEY);
            let val_name = to_wide(APP_VALUE);
            let mut hkey = HKEY::default();
            if RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_READ,
                &mut hkey,
            )
            .is_ok()
            {
                let mut size: u32 = 0;
                let exists = RegQueryValueExW(
                    hkey,
                    PCWSTR(val_name.as_ptr()),
                    None,
                    None,
                    None,
                    Some(&mut size),
                )
                .is_ok();
                let _ = RegCloseKey(hkey);
                return exists;
            }
            false
        }
    }

    pub fn set_autostart(enabled: bool) -> Result<(), String> {
        unsafe {
            let subkey = to_wide(RUN_KEY);
            let val_name = to_wide(APP_VALUE);
            let mut hkey = HKEY::default();
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_SET_VALUE,
                &mut hkey,
            )
            .ok()
            .map_err(|e| format!("Nie można otworzyć klucza rejestru Run: {e}"))?;

            let res = if enabled {
                let exe = std::env::current_exe()
                    .map_err(|e| format!("Nie można ustalić ścieżki exe: {e}"))?;
                let quoted = format!("\"{}\"", exe.to_string_lossy());
                let wide = to_wide(&quoted);
                let bytes = std::slice::from_raw_parts(
                    wide.as_ptr() as *const u8,
                    wide.len() * std::mem::size_of::<u16>(),
                );
                RegSetValueExW(hkey, PCWSTR(val_name.as_ptr()), 0, REG_SZ, Some(bytes))
                    .ok()
                    .map_err(|e| format!("Błąd zapisu autostartu: {e}"))
            } else {
                let _ = RegDeleteValueW(hkey, PCWSTR(val_name.as_ptr()));
                Ok(())
            };

            let _ = RegCloseKey(hkey);
            res
        }
    }

    pub fn is_vk_down(vkey: i32) -> bool {
        extern "system" {
            fn GetAsyncKeyState(vkey: i32) -> i16;
        }
        unsafe { (GetAsyncKeyState(vkey) as u16 & 0x8000) != 0 }
    }

    pub fn is_left_mouse_down() -> bool {
        is_vk_down(0x01)
    }

    pub fn sample_cursor_pixel_hex() -> Option<String> {
        unsafe {
            let mut pt = POINT::default();
            if GetCursorPos(&mut pt).is_err() {
                return None;
            }
            let hdc = GetDC(HWND::default());
            if hdc.is_invalid() {
                return None;
            }
            let pixel = GetPixel(hdc, pt.x, pt.y);
            let _ = ReleaseDC(HWND::default(), hdc);
            // CLR_INVALID == 0xFFFFFFFF
            if pixel.0 == 0xFFFF_FFFF {
                return None;
            }
            let r = (pixel.0 & 0xFF) as u8;
            let g = ((pixel.0 >> 8) & 0xFF) as u8;
            let b = ((pixel.0 >> 16) & 0xFF) as u8;
            Some(format!("#{:02x}{:02x}{:02x}", r, g, b))
        }
    }

    fn create_pipette_cursor() -> Option<(HCURSOR, HICON)> {
        // 32x32 monochrome pipette cursor (white fill '@' + black outline '#'), hotspot at tip (1, 30)
        const ART: [&str; 32] = [
            "................................",
            "................................",
            "................................",
            "................................",
            "................................",
            "................................",
            "......................####......",
            ".....................#@@@@#.....",
            "....................#@@@@@@#....",
            "...................#@@@@@@@#....",
            "..................#@@@@@@@#.....",
            "................###@@@@@@#......",
            "...............#@@@#####........",
            "................####@@@#........",
            "...............#@@#@@##.........",
            "..............#@@@@@##..........",
            ".............#@@@@@#............",
            "............#@@@@@#.............",
            "...........#@@@@@#..............",
            "..........#@@@@@#...............",
            ".........#@@@@@#................",
            "........#@@@@@#.................",
            ".......#@@@@@#..................",
            "......#@@@@@#...................",
            ".....#@@@@@#....................",
            "....#@@@@@#.....................",
            "...#@@@@@#......................",
            "..#@@@@##.......................",
            "..#@@@#.........................",
            ".#@@@#..........................",
            ".####...........................",
            "................................",
        ];

        // Monochrome cursor mask bitmap is 32x64: top 32 rows = AND mask, bottom 32 rows = XOR mask
        let mut bits = [0u8; 256];
        // Initialize AND mask (first 128 bytes) to 0xFF (transparent) and XOR mask (last 128) to 0x00
        for b in &mut bits[0..128] {
            *b = 0xFF;
        }
        for (y, row) in ART.iter().enumerate() {
            for (x, ch) in row.bytes().take(32).enumerate() {
                let byte_idx = y * 4 + (x / 8);
                let bit_mask = 1u8 << (7 - (x % 8));
                match ch {
                    b'#' => {
                        // Opaque black: AND=0, XOR=0
                        bits[byte_idx] &= !bit_mask;
                    }
                    b'@' => {
                        // Opaque white: AND=0, XOR=1
                        bits[byte_idx] &= !bit_mask;
                        bits[128 + byte_idx] |= bit_mask;
                    }
                    _ => {}
                }
            }
        }

        unsafe {
            let hbm_mask = CreateBitmap(32, 64, 1, 1, Some(bits.as_ptr() as *const _));
            if hbm_mask.is_invalid() {
                return None;
            }
            let info = ICONINFO {
                fIcon: BOOL(0),
                xHotspot: 1,
                yHotspot: 30,
                hbmMask: hbm_mask,
                hbmColor: HBITMAP::default(),
            };
            let hicon = CreateIconIndirect(&info).ok();
            let _ = DeleteObject(hbm_mask);
            hicon.map(|ic| (HCURSOR(ic.0), ic))
        }
    }

    struct EyedropperState {
        cursor: HCURSOR,
        picked: Option<String>,
        last_hex: Option<String>,
        last_emit: Instant,
        on_preview: Box<dyn Fn(Option<String>)>,
    }

    thread_local! {
        static EYEDROPPER_STATE: RefCell<Option<EyedropperState>> = const { RefCell::new(None) };
    }

    unsafe extern "system" fn eyedropper_wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_SETCURSOR => {
                EYEDROPPER_STATE.with(|cell| {
                    if let Some(st) = cell.borrow().as_ref() {
                        SetCursor(st.cursor);
                    }
                });
                LRESULT(1)
            }
            WM_MOUSEMOVE => {
                EYEDROPPER_STATE.with(|cell| {
                    if let Some(st) = cell.borrow_mut().as_mut() {
                        if st.last_emit.elapsed() >= Duration::from_millis(22) {
                            st.last_emit = Instant::now();
                            if let Some(hex) = sample_cursor_pixel_hex() {
                                if st.last_hex.as_deref() != Some(hex.as_str()) {
                                    st.last_hex = Some(hex.clone());
                                    (st.on_preview)(Some(hex));
                                }
                            }
                        }
                    }
                });
                LRESULT(0)
            }
            WM_LBUTTONDOWN => {
                let _ = ShowWindow(hwnd, SW_HIDE);
                std::thread::sleep(Duration::from_millis(25));
                EYEDROPPER_STATE.with(|cell| {
                    if let Some(st) = cell.borrow_mut().as_mut() {
                        st.picked = sample_cursor_pixel_hex().or_else(|| st.last_hex.clone());
                    }
                });
                PostQuitMessage(0);
                LRESULT(0)
            }
            WM_RBUTTONDOWN => {
                EYEDROPPER_STATE.with(|cell| {
                    if let Some(st) = cell.borrow_mut().as_mut() {
                        st.picked = None;
                    }
                });
                PostQuitMessage(0);
                LRESULT(0)
            }
            WM_KEYDOWN => {
                let vk = wparam.0 as i32;
                if vk == 0x1B {
                    // Escape -> cancel
                    EYEDROPPER_STATE.with(|cell| {
                        if let Some(st) = cell.borrow_mut().as_mut() {
                            st.picked = None;
                        }
                    });
                    PostQuitMessage(0);
                    return LRESULT(0);
                } else if vk == 0x0D || vk == 0x20 {
                    // Enter / Space -> pick hovered pixel
                    let _ = ShowWindow(hwnd, SW_HIDE);
                    std::thread::sleep(Duration::from_millis(25));
                    EYEDROPPER_STATE.with(|cell| {
                        if let Some(st) = cell.borrow_mut().as_mut() {
                            st.picked = sample_cursor_pixel_hex().or_else(|| st.last_hex.clone());
                        }
                    });
                    PostQuitMessage(0);
                    return LRESULT(0);
                }
                DefWindowProcW(hwnd, msg, wparam, lparam)
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    pub fn run_screen_eyedropper<F>(on_preview: F) -> Option<String>
    where
        F: Fn(Option<String>) + 'static,
    {
        // Wait for initial left-button release from clicking the pipette button
        let mut waited = 0;
        while is_left_mouse_down() && waited < 1500 {
            std::thread::sleep(Duration::from_millis(10));
            waited += 10;
        }

        unsafe {
            let custom_cursor = create_pipette_cursor();
            let cursor = custom_cursor
                .map(|(c, _)| c)
                .or_else(|| LoadCursorW(None, IDC_CROSS).ok())
                .unwrap_or_default();

            let class_name = to_wide("CustomThemiaEyedropperOverlay");
            let wc = WNDCLASSW {
                lpfnWndProc: Some(eyedropper_wnd_proc),
                hInstance: HINSTANCE::default(),
                hCursor: cursor,
                hbrBackground: HBRUSH(GetStockObject(BLACK_BRUSH).0),
                lpszClassName: PCWSTR(class_name.as_ptr()),
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);

            let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
            let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
            let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN).max(1);
            let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN).max(1);

            EYEDROPPER_STATE.with(|cell| {
                *cell.borrow_mut() = Some(EyedropperState {
                    cursor,
                    picked: None,
                    last_hex: None,
                    last_emit: Instant::now() - Duration::from_secs(1),
                    on_preview: Box::new(on_preview),
                });
            });

            let hwnd = CreateWindowExW(
                WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED,
                PCWSTR(class_name.as_ptr()),
                PCWSTR::null(),
                WS_POPUP | WS_VISIBLE,
                vx,
                vy,
                vw,
                vh,
                HWND::default(),
                None,
                HINSTANCE::default(),
                None,
            );

            let result = if let Ok(hwnd) = hwnd {
                // Alpha = 1/255: virtually invisible while intercepting mouse moves & clicks across ALL monitors
                let _ = SetLayeredWindowAttributes(hwnd, COLORREF(0), 1, LWA_ALPHA);
                let _ = ShowWindow(hwnd, SW_SHOW);
                let _ = SetForegroundWindow(hwnd);
                SetCursor(cursor);

                let mut msg = MSG::default();
                while GetMessageW(&mut msg, HWND::default(), 0, 0).as_bool() {
                    let _ = TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
                let _ = DestroyWindow(hwnd);

                EYEDROPPER_STATE.with(|cell| {
                    let st_opt = cell.borrow_mut().take();
                    if let Some(ref st) = st_opt {
                        (st.on_preview)(None);
                    }
                    st_opt.and_then(|st| st.picked)
                })
            } else {
                EYEDROPPER_STATE.with(|cell| {
                    if let Some(st) = cell.borrow_mut().take() {
                        (st.on_preview)(None);
                    }
                });
                None
            };

            if let Some((_, hicon)) = custom_cursor {
                let _ = DestroyIcon(hicon);
            }

            result
        }
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn acquire_single_instance_lock() -> bool {
        true
    }
    pub fn cleanup_widget_window(_raw_hwnd: isize) {}
    pub fn apply_widget_window_mode(_raw_hwnd: isize, _pin_mode: &str, _edit_mode: bool) {}
    pub fn list_installed_fonts() -> Vec<String> {
        vec![
            "JetBrains Mono".to_string(),
            "IBM Plex Mono".to_string(),
            "Share Tech Mono".to_string(),
            "Space Mono".to_string(),
        ]
    }
    pub fn get_autostart() -> bool {
        false
    }
    pub fn set_autostart(_enabled: bool) -> Result<(), String> {
        Ok(())
    }
    pub fn is_vk_down(_vkey: i32) -> bool {
        false
    }
    pub fn is_left_mouse_down() -> bool {
        false
    }
    pub fn sample_cursor_pixel_hex() -> Option<String> {
        None
    }
    pub fn run_screen_eyedropper<F>(_on_preview: F) -> Option<String>
    where
        F: Fn(Option<String>) + 'static,
    {
        None
    }
}

pub use platform::{
    acquire_single_instance_lock, apply_widget_window_mode, cleanup_widget_window, get_autostart,
    is_left_mouse_down, list_installed_fonts, run_screen_eyedropper, set_autostart,
};
