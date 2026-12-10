**Türkçe** | [English](ROLE_SYSTEM_SUMMARY.en.md)

# 🔐 IoTendra Rol Tabanlı Yetkilendirme Sistemi

## ✅ Tamamlanan Özellikler

### 🏗️ Temel Yapı
- **6 Farklı Rol Tipi**: SystemAdmin, TenantAdmin, Manager, Operator, Viewer, Child
- **URL Tabanlı Yönlendirme**: Her rol kendi URL prefix'ine sahip (/admin, /manager, /operator, /viewer, /child)
- **Granüler İzin Sistemi**: 20+ farklı izin kategorisi
- **Middleware Tabanlı Güvenlik**: Otomatik URL erişim kontrolü

### 🎯 Rol Hiyerarşisi
```
SystemAdmin (/admin)
├── Tüm sistem yönetimi
├── Tenant yönetimi
└── Kullanıcı yönetimi

TenantAdmin (/manager)
├── Ev sahibi yetkisi
├── Kullanıcı oluşturma/yönetme
├── Cihaz yönetimi
└── Alt hesap yönetimi

Manager (/manager)
├── Kısıtlı yönetim
├── Cihaz kontrolü
└── Raporlar

Operator (/operator)
├── Cihaz kontrolü
└── Sensör görüntüleme

Viewer (/viewer)
└── Sadece görüntüleme

Child (/child)
├── Güvenli cihaz kontrolü
├── Işık açma/kapama
└── Perde kontrolü
```

### 🛡️ Güvenlik Özellikleri
- **URL Tabanlı Erişim Kontrolü**: Yanlış URL'ye erişim otomatik yönlendirme
- **İzin Tabanlı API Güvenliği**: Her endpoint için granüler izin kontrolü
- **Çocuk Güvenli Kontroller**: Sadece güvenli cihazlara erişim
- **Tenant İzolasyonu**: Kullanıcılar sadece kendi tenant'larına erişebilir

### 📱 Kullanıcı Deneyimi
- **Rol Bazlı Dashboard**: Her rol kendi özelleştirilmiş arayüzü
- **Dinamik Menü**: Sadece yetkili özellikler görünür
- **Profil Yönetimi**: Kullanıcılar kendi profillerini güncelleyebilir
- **Gerçek Zamanlı Yetki Kontrolü**: Anlık izin değişiklikleri

## 🚀 Kullanım Senaryoları

### 👨‍👩‍👧‍👦 Aile Kullanımı
```
Baba (TenantAdmin) → Tüm ev kontrolü + kullanıcı yönetimi
Anne (Manager) → Cihaz kontrolü + raporlar
Çocuk (Child) → Sadece kendi odasındaki ışık/perde
```

### 🏢 İş Yeri Kullanımı
```
IT Admin (SystemAdmin) → Sistem yönetimi
Ofis Müdürü (TenantAdmin) → Ofis kullanıcı yönetimi
Çalışan (Operator) → Kendi alanındaki cihazlar
Misafir (Viewer) → Sadece görüntüleme
```

## 🔧 Teknik Detaylar

### 📊 Database Yapısı
- **Role**: Rol tanımları ve URL prefix'leri
- **Permission**: Granüler izin tanımları
- **RolePermission**: Rol-izin ilişkileri
- **User**: Kullanıcı-rol atamaları

### 🌐 API Endpoints
```
/api/admin/*     → SystemAdmin
/api/manager/*   → TenantAdmin, Manager
/api/operator/*  → Operator
/api/viewer/*    → Viewer
/api/child/*     → Child
```

### 🔒 İzin Kategorileri
- **System**: Sistem yönetimi
- **User**: Kullanıcı yönetimi
- **Device**: Cihaz yönetimi
- **SubAccount**: Alt hesap yönetimi
- **Sensor**: Sensör verileri
- **Control**: Cihaz kontrolü
- **Report**: Raporlar
- **Profile**: Profil yönetimi

## 🎉 Sonuç

Bu sistem ile:
- ✅ Her kullanıcı sadece yetkili olduğu alanlara erişebilir
- ✅ URL tabanlı otomatik yönlendirme çalışır
- ✅ Çocuklar güvenli şekilde cihazları kontrol edebilir
- ✅ Ev sahipleri diğer kullanıcıları yönetebilir
- ✅ Sistem adminleri tüm sistemi kontrol edebilir

**Profesyonel, güvenli ve kullanıcı dostu bir rol yönetim sistemi tamamlandı! 🚀**