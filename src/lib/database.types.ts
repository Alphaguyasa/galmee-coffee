// Generated from the live `galmee` schema (Supabase generate_typescript_types).
// Regenerate after any migration; do not edit by hand. Core objects and this app's `cf_` objects only.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          created_at: string
          id: number
          row_id: string | null
          table_name: string | null
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: never
          row_id?: string | null
          table_name?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: never
          row_id?: string | null
          table_name?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_payments: {
        Row: {
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          method: string
          months: number
          note: string | null
          reference: string
          status: string
          submitted_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          method?: string
          months: number
          note?: string | null
          reference: string
          status?: string
          submitted_by: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          method?: string
          months?: number
          note?: string | null
          reference?: string
          status?: string
          submitted_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "billing_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          created_at: string
          customer_id: string | null
          ends_at: string
          id: string
          notes: string | null
          resource_id: string
          resource_type: string
          starts_at: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          ends_at: string
          id?: string
          notes?: string | null
          resource_id: string
          resource_type: string
          starts_at: string
          status?: string
          tenant_id?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          ends_at?: string
          id?: string
          notes?: string | null
          resource_id?: string
          resource_type?: string
          starts_at?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_chat_state: {
        Row: {
          chat_id: string
          cmd_count: number
          last_tenant: string | null
          last_update_id: number | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          cmd_count?: number
          last_tenant?: string | null
          last_update_id?: number | null
          window_start?: string | null
        }
        Update: {
          chat_id?: string
          cmd_count?: number
          last_tenant?: string | null
          last_update_id?: number | null
          window_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_chat_state_last_tenant_fkey"
            columns: ["last_tenant"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "bot_chat_state_last_tenant_fkey"
            columns: ["last_tenant"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_delivery_log: {
        Row: {
          alerted_at: string | null
          channel: string
          day: string
          failed: number
          folded: number
          sent: number
          skipped: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          channel: string
          day: string
          failed?: number
          folded?: number
          sent?: number
          skipped?: number
          tenant_id: string
        }
        Update: {
          alerted_at?: string | null
          channel?: string
          day?: string
          failed?: number
          folded?: number
          sent?: number
          skipped?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_delivery_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "bot_delivery_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_link_codes: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string
          customer_id: string | null
          decided_at: string | null
          decision: string | null
          expires_at: string
          guardian_id: string | null
          id: string
          kind: string
          pending_at: string | null
          pending_chat: string | null
          pending_name: string | null
          tenant_id: string
          used_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          created_by?: string
          customer_id?: string | null
          decided_at?: string | null
          decision?: string | null
          expires_at: string
          guardian_id?: string | null
          id?: string
          kind: string
          pending_at?: string | null
          pending_chat?: string | null
          pending_name?: string | null
          tenant_id: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string
          customer_id?: string | null
          decided_at?: string | null
          decision?: string | null
          expires_at?: string
          guardian_id?: string | null
          id?: string
          kind?: string
          pending_at?: string | null
          pending_chat?: string | null
          pending_name?: string | null
          tenant_id?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_link_codes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "bot_link_codes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bot_link_codes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "bot_link_codes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_links: {
        Row: {
          active: boolean
          brief_day: string | null
          chat_id: string
          created_at: string
          customer_id: string | null
          guardian_id: string | null
          id: string
          kind: string
          lang: string
          revoked_at: string | null
          summary_day: string | null
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brief_day?: string | null
          chat_id: string
          created_at?: string
          customer_id?: string | null
          guardian_id?: string | null
          id?: string
          kind: string
          lang?: string
          revoked_at?: string | null
          summary_day?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          brief_day?: string | null
          chat_id?: string
          created_at?: string
          customer_id?: string | null
          guardian_id?: string | null
          id?: string
          kind?: string
          lang?: string
          revoked_at?: string | null
          summary_day?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_links_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "bot_links_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bot_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "bot_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_settings: {
        Row: {
          bot_username: string | null
          id: boolean
          notify_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bot_username?: string | null
          id?: boolean
          notify_url?: string | null
          updated_at?: string
        }
        Update: {
          bot_username?: string | null
          id?: boolean
          notify_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          tenant_id?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "branches_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_moves: {
        Row: {
          amount: number
          business_date: string
          category: string | null
          client_ref: string | null
          created_at: string
          created_by: string
          created_by_name: string | null
          id: string
          kind: string
          method: Database["public"]["Enums"]["pay_method"]
          note: string | null
          tenant_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_date: string
          category?: string | null
          client_ref?: string | null
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          kind: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          business_date?: string
          category?: string | null
          client_ref?: string | null
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          kind?: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_moves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cash_moves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_advances: {
        Row: {
          amount: number
          client_ref: string | null
          created_at: string
          created_by: string
          farmer_id: string
          id: string
          kind: string
          method: Database["public"]["Enums"]["pay_method"]
          note: string | null
          paid_on: string
          tenant_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_ref?: string | null
          created_at?: string
          created_by?: string
          farmer_id: string
          id?: string
          kind?: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          paid_on?: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          client_ref?: string | null
          created_at?: string
          created_by?: string
          farmer_id?: string
          id?: string
          kind?: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          paid_on?: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cf_advances_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_advances_tenant_id_farmer_id_fkey"
            columns: ["tenant_id", "farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmer_balances"
            referencedColumns: ["tenant_id", "farmer_id"]
          },
          {
            foreignKeyName: "cf_advances_tenant_id_farmer_id_fkey"
            columns: ["tenant_id", "farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmers"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_advances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_advances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_advances_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      cf_bonuses: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          credited_on: string
          farmer_id: string
          id: string
          kg: number
          rate: number
          season_id: string
          tenant_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          credited_on: string
          farmer_id: string
          id?: string
          kg: number
          rate: number
          season_id: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          credited_on?: string
          farmer_id?: string
          id?: string
          kg?: number
          rate?: number
          season_id?: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cf_bonuses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_bonuses_farmer_id_fkey"
            columns: ["farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmer_balances"
            referencedColumns: ["farmer_id"]
          },
          {
            foreignKeyName: "cf_bonuses_farmer_id_fkey"
            columns: ["farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_bonuses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_bonuses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_bonuses_tenant_id_season_id_fkey"
            columns: ["tenant_id", "season_id"]
            isOneToOne: false
            referencedRelation: "cf_seasons"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_bonuses_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      cf_card_lookups: {
        Row: {
          minute: string
          n: number
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          minute: string
          n?: number
          tenant_id?: string
          user_id: string
        }
        Update: {
          minute?: string
          n?: number
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_card_lookups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_card_lookups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_cash_moves: {
        Row: {
          amount: number
          client_ref: string
          created_at: string
          created_by: string
          id: string
          kind: string
          note: string | null
          tenant_id: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_ref: string
          created_at?: string
          created_by: string
          id?: string
          kind: string
          note?: string | null
          tenant_id?: string
          user_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          client_ref?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          note?: string | null
          tenant_id?: string
          user_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cf_cash_moves_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_cash_moves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_cash_moves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_cash_moves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_cash_moves_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      cf_farmer_plots: {
        Row: {
          accuracy_m: number | null
          client_ref: string
          created_at: string
          created_by: string
          farmer_id: string
          hectares: number | null
          id: string
          lat: number
          lng: number
          name: string | null
          removed_at: string | null
          removed_by: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          client_ref: string
          created_at?: string
          created_by: string
          farmer_id: string
          hectares?: number | null
          id?: string
          lat: number
          lng: number
          name?: string | null
          removed_at?: string | null
          removed_by?: string | null
          tenant_id?: string
        }
        Update: {
          accuracy_m?: number | null
          client_ref?: string
          created_at?: string
          created_by?: string
          farmer_id?: string
          hectares?: number | null
          id?: string
          lat?: number
          lng?: number
          name?: string | null
          removed_at?: string | null
          removed_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_farmer_plots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_farmer_plots_farmer_id_fkey"
            columns: ["farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmer_balances"
            referencedColumns: ["farmer_id"]
          },
          {
            foreignKeyName: "cf_farmer_plots_farmer_id_fkey"
            columns: ["farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_farmer_plots_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_farmer_plots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_farmer_plots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_farmers: {
        Row: {
          active: boolean
          card_code: string | null
          card_issued_at: string | null
          created_at: string
          created_by: string | null
          farmer_no: number
          id: string
          kebele: string
          name: string
          phone: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          card_code?: string | null
          card_issued_at?: string | null
          created_at?: string
          created_by?: string | null
          farmer_no: number
          id?: string
          kebele: string
          name: string
          phone?: string | null
          tenant_id?: string
        }
        Update: {
          active?: boolean
          card_code?: string | null
          card_issued_at?: string | null
          created_at?: string
          created_by?: string | null
          farmer_no?: number
          id?: string
          kebele?: string
          name?: string
          phone?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_farmers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_farmers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_farmers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_grades: {
        Row: {
          active: boolean
          code: string
          created_at: string
          default_price: number
          id: string
          name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          default_price: number
          id?: string
          name: string
          tenant_id?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          default_price?: number
          id?: string
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_lot_counts: {
        Row: {
          book_kg: number
          client_ref: string
          counted_by: string
          counted_by_name: string | null
          created_at: string
          id: string
          kg: number
          lot_id: string
          note: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          book_kg: number
          client_ref: string
          counted_by: string
          counted_by_name?: string | null
          created_at?: string
          id?: string
          kg: number
          lot_id: string
          note?: string | null
          tenant_id?: string
        }
        Update: {
          book_kg?: number
          client_ref?: string
          counted_by?: string
          counted_by_name?: string | null
          created_at?: string
          id?: string
          kg?: number
          lot_id?: string
          note?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_lot_counts_counted_by_fkey"
            columns: ["counted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_lot_counts_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "cf_lot_totals"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "cf_lot_counts_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "cf_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_lot_counts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_lot_counts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_lots: {
        Row: {
          closed_at: string | null
          code: string
          created_at: string
          created_by: string | null
          dispatched_at: string | null
          dispatched_to: string | null
          grade_id: string
          id: string
          lot_no: number
          opened_on: string
          sold_amount: number | null
          sold_kg: number | null
          sold_recorded_at: string | null
          sold_recorded_by: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          dispatched_at?: string | null
          dispatched_to?: string | null
          grade_id: string
          id?: string
          lot_no: number
          opened_on?: string
          sold_amount?: number | null
          sold_kg?: number | null
          sold_recorded_at?: string | null
          sold_recorded_by?: string | null
          status?: string
          tenant_id?: string
        }
        Update: {
          closed_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          dispatched_at?: string | null
          dispatched_to?: string | null
          grade_id?: string
          id?: string
          lot_no?: number
          opened_on?: string
          sold_amount?: number | null
          sold_kg?: number | null
          sold_recorded_at?: string | null
          sold_recorded_by?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_lots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_lots_sold_recorded_by_fkey"
            columns: ["sold_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_grades"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_stock_by_grade"
            referencedColumns: ["tenant_id", "grade_id"]
          },
        ]
      }
      cf_points: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          tenant_id?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_points_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_points_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_purchases: {
        Row: {
          amount: number | null
          client_ref: string | null
          created_at: string
          created_by: string
          farmer_id: string
          grade_id: string
          id: string
          kg: number
          lot_id: string
          moisture_note: string | null
          point_id: string | null
          price_per_kg: number
          purchased_on: string
          tenant_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: never
          client_ref?: string | null
          created_at?: string
          created_by?: string
          farmer_id: string
          grade_id: string
          id?: string
          kg: number
          lot_id: string
          moisture_note?: string | null
          point_id?: string | null
          price_per_kg: number
          purchased_on?: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: never
          client_ref?: string | null
          created_at?: string
          created_by?: string
          farmer_id?: string
          grade_id?: string
          id?: string
          kg?: number
          lot_id?: string
          moisture_note?: string | null
          point_id?: string | null
          price_per_kg?: number
          purchased_on?: string
          tenant_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cf_purchases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cf_purchases_point_fkey"
            columns: ["tenant_id", "point_id"]
            isOneToOne: false
            referencedRelation: "cf_points"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_farmer_id_fkey"
            columns: ["tenant_id", "farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmer_balances"
            referencedColumns: ["tenant_id", "farmer_id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_farmer_id_fkey"
            columns: ["tenant_id", "farmer_id"]
            isOneToOne: false
            referencedRelation: "cf_farmers"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_grades"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_stock_by_grade"
            referencedColumns: ["tenant_id", "grade_id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_lot_id_fkey"
            columns: ["tenant_id", "lot_id"]
            isOneToOne: false
            referencedRelation: "cf_lot_totals"
            referencedColumns: ["tenant_id", "lot_id"]
          },
          {
            foreignKeyName: "cf_purchases_tenant_id_lot_id_fkey"
            columns: ["tenant_id", "lot_id"]
            isOneToOne: false
            referencedRelation: "cf_lots"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_purchases_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      cf_seasons: {
        Row: {
          bonus_per_kg: number
          ceiling_per_kg: number
          created_at: string
          ends_on: string
          id: string
          name: string
          opens_on: string
          starts_on: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_per_kg?: number
          ceiling_per_kg?: number
          created_at?: string
          ends_on: string
          id?: string
          name: string
          opens_on: string
          starts_on: string
          tenant_id?: string
        }
        Update: {
          bonus_per_kg?: number
          ceiling_per_kg?: number
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          opens_on?: string
          starts_on?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_seasons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_seasons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_settings: {
        Row: {
          quiet_days: number
          season_from_day: number
          season_from_month: number
          season_to_day: number
          season_to_month: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          quiet_days?: number
          season_from_day?: number
          season_from_month?: number
          season_to_day?: number
          season_to_month?: number
          tenant_id?: string
          updated_at?: string
        }
        Update: {
          quiet_days?: number
          season_from_day?: number
          season_from_month?: number
          season_to_day?: number
          season_to_month?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cf_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_ledger: {
        Row: {
          amount: number
          created_at: string
          customer_id: string
          due_date: string | null
          id: string
          note: string | null
          ref_id: string | null
          ref_table: string | null
          tenant_id: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_id: string
          due_date?: string | null
          id?: string
          note?: string | null
          ref_id?: string | null
          ref_table?: string | null
          tenant_id?: string
          type: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          customer_id?: string
          due_date?: string | null
          id?: string
          note?: string | null
          ref_id?: string | null
          ref_table?: string | null
          tenant_id?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "credit_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_ledger_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "credit_ledger_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          credit_limit: number | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          telegram_chat_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_limit?: number | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          telegram_chat_id?: string | null
          tenant_id?: string
        }
        Update: {
          created_at?: string
          credit_limit?: number | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          telegram_chat_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      holidays: {
        Row: {
          code: string
          day: string
          kind: string
          public_holiday: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          day: string
          kind: string
          public_holiday: boolean
        }
        Update: {
          code?: string
          day?: string
          kind?: string
          public_holiday?: boolean
        }
        Relationships: []
      }
      import_drafts: {
        Row: {
          confirm_ref: string | null
          confirm_result: Json | null
          created_at: string
          created_by: string
          extracted: Json | null
          id: string
          kind: string
          last_read_at: string | null
          photo_path: string
          read_attempts: number
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirm_ref?: string | null
          confirm_result?: Json | null
          created_at?: string
          created_by: string
          extracted?: Json | null
          id?: string
          kind: string
          last_read_at?: string | null
          photo_path: string
          read_attempts?: number
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Update: {
          confirm_ref?: string | null
          confirm_result?: Json | null
          created_at?: string
          created_by?: string
          extracted?: Json | null
          id?: string
          kind?: string
          last_read_at?: string | null
          photo_path?: string
          read_attempts?: number
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "import_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_reads: {
        Row: {
          created_at: string
          draft_id: string
          id: number
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_id: string
          id?: never
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          draft_id?: string
          id?: never
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_reads_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "import_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_reads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "import_reads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          active: boolean
          category: string | null
          cost: number
          created_at: string
          id: string
          name_am: string | null
          name_en: string
          name_om: string | null
          price: number
          reorder_level: number
          sku: string | null
          tenant_id: string
          tracks_expiry: boolean
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          cost?: number
          created_at?: string
          id?: string
          name_am?: string | null
          name_en: string
          name_om?: string | null
          price?: number
          reorder_level?: number
          sku?: string | null
          tenant_id?: string
          tracks_expiry?: boolean
          unit?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          cost?: number
          created_at?: string
          id?: string
          name_am?: string | null
          name_en?: string
          name_om?: string | null
          price?: number
          reorder_level?: number
          sku?: string | null
          tenant_id?: string
          tracks_expiry?: boolean
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          attempts: number
          body: string
          buttons: Json | null
          channel: string
          claimed_until: string | null
          class: string
          created_at: string
          folded_into: string | null
          id: string
          kind: string
          last_error: string | null
          payload: Json | null
          persona: string | null
          retry_at: string | null
          sent_at: string | null
          status: string
          tenant_id: string
          to_addr: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          buttons?: Json | null
          channel: string
          claimed_until?: string | null
          class?: string
          created_at?: string
          folded_into?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          payload?: Json | null
          persona?: string | null
          retry_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id?: string
          to_addr: string
        }
        Update: {
          attempts?: number
          body?: string
          buttons?: Json | null
          channel?: string
          claimed_until?: string | null
          class?: string
          created_at?: string
          folded_into?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          payload?: Json | null
          persona?: string | null
          retry_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id?: string
          to_addr?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_folded_into_fkey"
            columns: ["folded_into"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          amount_santim: number
          channel: Database["public"]["Enums"]["pay_method"]
          client_ref: string
          confidence: number | null
          counterparty_name: string | null
          counterparty_phone: string | null
          direction: string
          id: string
          occurred_at: string
          parser_rule_id: string | null
          provider_txn_id: string | null
          received_at: string
          received_by: string
          source: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_santim: number
          channel: Database["public"]["Enums"]["pay_method"]
          client_ref: string
          confidence?: number | null
          counterparty_name?: string | null
          counterparty_phone?: string | null
          direction: string
          id?: string
          occurred_at: string
          parser_rule_id?: string | null
          provider_txn_id?: string | null
          received_at?: string
          received_by: string
          source?: string
          status?: string
          tenant_id?: string
        }
        Update: {
          amount_santim?: number
          channel?: Database["public"]["Enums"]["pay_method"]
          client_ref?: string
          confidence?: number | null
          counterparty_name?: string | null
          counterparty_phone?: string | null
          direction?: string
          id?: string
          occurred_at?: string
          parser_rule_id?: string | null
          provider_txn_id?: string | null
          received_at?: string
          received_by?: string
          source?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "payment_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          client_ref: string | null
          created_at: string
          customer_id: string | null
          id: string
          method: Database["public"]["Enums"]["pay_method"]
          ref_id: string | null
          ref_table: string | null
          reference: string | null
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_ref?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["pay_method"]
          ref_id?: string | null
          ref_table?: string | null
          reference?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          client_ref?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["pay_method"]
          ref_id?: string | null
          ref_table?: string | null
          reference?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          full_name: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          sessions_revoked_at: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          full_name: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sessions_revoked_at?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sessions_revoked_at?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_lines: {
        Row: {
          id: string
          item_id: string
          price: number
          qty: number
          sale_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          price: number
          qty: number
          sale_id: string
          tenant_id?: string
        }
        Update: {
          id?: string
          item_id?: string
          price?: number
          qty?: number
          sale_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "item_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "sale_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "sale_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          client_ref: string | null
          created_at: string
          customer_id: string | null
          id: string
          method: Database["public"]["Enums"]["pay_method"] | null
          paid: number
          staff_id: string | null
          tenant_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          client_ref?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["pay_method"] | null
          paid?: number
          staff_id?: string | null
          tenant_id?: string
          total?: number
        }
        Update: {
          client_ref?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["pay_method"] | null
          paid?: number
          staff_id?: string | null
          tenant_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "sales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invites: {
        Row: {
          code: string
          created_at: string
          created_by: string
          display_name: string | null
          expires_at: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          tenant_id: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          display_name?: string | null
          expires_at?: string
          id?: string
          phone?: string | null
          role: Database["public"]["Enums"]["user_role"]
          tenant_id: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          display_name?: string | null
          expires_at?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          tenant_id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_invites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "staff_invites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_batches: {
        Row: {
          batch_no: string | null
          cost: number
          expiry_date: string | null
          id: string
          item_id: string
          qty: number
          received_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          batch_no?: string | null
          cost?: number
          expiry_date?: string | null
          id?: string
          item_id: string
          qty?: number
          received_at?: string
          tenant_id?: string
        }
        Update: {
          batch_no?: string | null
          cost?: number
          expiry_date?: string | null
          id?: string
          item_id?: string
          qty?: number
          received_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_batches_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "item_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "stock_batches_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_batches_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "stock_batches_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          batch_id: string | null
          created_at: string
          id: string
          item_id: string
          qty: number
          reason: string | null
          ref_id: string | null
          ref_table: string | null
          tenant_id: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          created_at?: string
          id?: string
          item_id: string
          qty: number
          reason?: string | null
          ref_id?: string | null
          ref_table?: string | null
          tenant_id?: string
          type: string
          user_id?: string | null
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          id?: string
          item_id?: string
          qty?: number
          reason?: string | null
          ref_id?: string | null
          ref_table?: string | null
          tenant_id?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "stock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "item_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "stock_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          canceled_at: string | null
          exempt: boolean
          grace_days: number
          monthly_fee: number | null
          paid_until: string | null
          plan: string
          setup_fee: number | null
          tenant_id: string
          trial_days: number
          trial_started_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canceled_at?: string | null
          exempt?: boolean
          grace_days?: number
          monthly_fee?: number | null
          paid_until?: string | null
          plan?: string
          setup_fee?: number | null
          tenant_id: string
          trial_days?: number
          trial_started_on?: string
          updated_at?: string
        }
        Update: {
          canceled_at?: string | null
          exempt?: boolean
          grace_days?: number
          monthly_fee?: number | null
          paid_until?: string | null
          plan?: string
          setup_fee?: number | null
          tenant_id?: string
          trial_days?: number
          trial_started_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_notify_settings: {
        Row: {
          observance: string
          quiet_from: string
          quiet_to: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          observance?: string
          quiet_from?: string
          quiet_to?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          observance?: string
          quiet_from?: string
          quiet_to?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_notify_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "tenant_notify_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_signing_keys: {
        Row: {
          created_at: string
          id: string
          key_id: string
          public_key: string
          retired_at: string | null
          revoked_at: string | null
          revoked_reason: string | null
          rotate_requested_at: string | null
          status: string
          tenant_id: string
          vault_secret_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: string
          public_key: string
          retired_at?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          rotate_requested_at?: string | null
          status?: string
          tenant_id: string
          vault_secret_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: string
          public_key?: string
          retired_at?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          rotate_requested_at?: string | null
          status?: string
          tenant_id?: string
          vault_secret_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_signing_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "tenant_signing_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address: string | null
          created_at: string
          default_lang: string
          id: string
          logo_url: string | null
          name: string
          phone: string | null
          status: string
          vertical: Database["public"]["Enums"]["vertical"]
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          default_lang?: string
          id?: string
          logo_url?: string | null
          name: string
          phone?: string | null
          status?: string
          vertical: Database["public"]["Enums"]["vertical"]
        }
        Update: {
          address?: string | null
          created_at?: string
          default_lang?: string
          id?: string
          logo_url?: string | null
          name?: string
          phone?: string | null
          status?: string
          vertical?: Database["public"]["Enums"]["vertical"]
        }
        Relationships: []
      }
    }
    Views: {
      cf_farmer_balances: {
        Row: {
          advanced: number | null
          bonus: number | null
          bought: number | null
          due: number | null
          farmer_id: string | null
          kg: number | null
          paid: number | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cf_farmers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_farmers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cf_lot_totals: {
        Row: {
          amount: number | null
          closed_at: string | null
          code: string | null
          dispatched_at: string | null
          dispatched_to: string | null
          grade_code: string | null
          grade_id: string | null
          grade_name: string | null
          kg: number | null
          lot_id: string | null
          margin: number | null
          opened_on: string | null
          purchases: number | null
          sold_amount: number | null
          sold_kg: number | null
          sold_price_per_kg: number | null
          status: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cf_lots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_grades"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "cf_lots_tenant_id_grade_id_fkey"
            columns: ["tenant_id", "grade_id"]
            isOneToOne: false
            referencedRelation: "cf_stock_by_grade"
            referencedColumns: ["tenant_id", "grade_id"]
          },
        ]
      }
      cf_owner_summary: {
        Row: {
          attention_count: number | null
          cash_total: number | null
          credit_total: number | null
          day: string | null
          extra: Json | null
          owed_total: number | null
          sales_total: number | null
          tenant_id: string | null
          tx_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      cf_stock_by_grade: {
        Row: {
          active: boolean | null
          code: string | null
          cost_on_hand: number | null
          grade_id: string | null
          kg_dispatched: number | null
          kg_on_hand: number | null
          name: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cf_grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "cf_grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_balances: {
        Row: {
          balance: number | null
          credit_limit: number | null
          customer_id: string | null
          name: string | null
          oldest_debt_at: string | null
          phone: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      item_stock: {
        Row: {
          item_id: string | null
          name_am: string | null
          name_en: string | null
          name_om: string | null
          next_expiry: string | null
          qty_on_hand: number | null
          reorder_level: number | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_match_queue: {
        Row: {
          amount_santim: number | null
          candidates: number | null
          channel: Database["public"]["Enums"]["pay_method"] | null
          counterparty_name: string | null
          counterparty_phone: string | null
          event_id: string | null
          match_state: string | null
          matched_sale_id: string | null
          occurred_at: string | null
          provider_txn_id: string | null
          received_at: string | null
          status: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "payment_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "cf_owner_summary"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "payment_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adjust_stock: {
        Args: { p_batch: string; p_new_qty: number; p_reason: string }
        Returns: undefined
      }
      billing_decide_payment: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: string
      }
      billing_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          days_left: number
          grace_days: number
          paid_until: string
          plan: string
          status: string
        }[]
      }
      billing_submit_payment: {
        Args: { p_amount: number; p_months: number; p_reference: string }
        Returns: string
      }
      bot_bind_chat: {
        Args: { p_chat: string; p_chat_name?: string; p_code: string }
        Returns: Json
      }
      bot_chat_lang: { Args: { p_chat: string }; Returns: string }
      bot_confirm_link: {
        Args: { p_accept: boolean; p_id: string }
        Returns: Json
      }
      bot_create_link_code: {
        Args: { p_customer?: string; p_kind: string; p_user?: string }
        Returns: string
      }
      bot_cron_secret_ok: { Args: { p_candidate: string }; Returns: boolean }
      bot_notify_claim: {
        Args: { p_channels: string[]; p_limit: number }
        Returns: {
          attempts: number
          body: string
          channel: string
          id: string
          tenant_id: string
          to_addr: string
        }[]
      }
      bot_notify_result: {
        Args: {
          p_error?: string
          p_id: string
          p_outcome: string
          p_retry_after?: number
        }
        Returns: string
      }
      bot_pending_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          chat_name: string
          expires_at: string
          id: string
          kind: string
          requested_at: string
        }[]
      }
      bot_rate_check: { Args: { p_chat: string }; Returns: string }
      bot_revoke_link: { Args: { p_link: string }; Returns: undefined }
      bot_seen_update: {
        Args: { p_chat: string; p_update_id: number }
        Returns: boolean
      }
      bot_set_lang: {
        Args: { p_chat: string; p_lang: string }
        Returns: number
      }
      bot_set_tenant: {
        Args: { p_chat: string; p_tenant: string }
        Returns: boolean
      }
      bot_stop_chat: { Args: { p_chat: string }; Returns: number }
      cash_move_record: {
        Args: {
          p_amount: number
          p_category?: string
          p_client_ref?: string
          p_day?: string
          p_kind: string
          p_method?: Database["public"]["Enums"]["pay_method"]
          p_note?: string
        }
        Returns: string
      }
      cash_move_void: {
        Args: { p_move: string; p_reason: string }
        Returns: undefined
      }
      cash_moves_by_day: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cash_in: number
          cash_out: number
          day: string
          expenses: number
          taken_by_owner: number
          to_bank: number
        }[]
      }
      cf_add_farmer: {
        Args: { p_kebele: string; p_name: string; p_phone?: string }
        Returns: string
      }
      cf_add_plot: {
        Args: {
          p_accuracy?: number
          p_client_ref?: string
          p_farmer: string
          p_hectares?: number
          p_lat: number
          p_lng: number
          p_name?: string
        }
        Returns: string
      }
      cf_cash_held: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          full_name: string
          given: number
          held: number
          paid: number
          returned: number
          since: string
          user_id: string
        }[]
      }
      cf_close_lot: { Args: { p_lot: string }; Returns: undefined }
      cf_count_lot: {
        Args: {
          p_client_ref?: string
          p_kg: number
          p_lot: string
          p_note?: string
        }
        Returns: string
      }
      cf_credit_bonus: {
        Args: { p_farmer?: string; p_season: string }
        Returns: {
          amount: number
          farmers: number
        }[]
      }
      cf_daily_by_grade: {
        Args: { p_day: string }
        Returns: {
          amount: number
          avg_price: number
          code: string
          farmers: number
          grade_id: string
          kg: number
          name: string
          purchases: number
        }[]
      }
      cf_dispatch_lot: {
        Args: { p_lot: string; p_to: string }
        Returns: undefined
      }
      cf_farmer_statement: {
        Args: { p_farmer: string }
        Returns: {
          balance: number
          credit: number
          day: string
          debit: number
          entry: string
          id: string
          kg: number
          label: string
          method: Database["public"]["Enums"]["pay_method"]
          moisture: string
          price: number
          void_reason: string
          voided: boolean
        }[]
      }
      cf_issue_card: { Args: { p_farmer: string }; Returns: Json }
      cf_lookup_card: { Args: { p_code: string }; Returns: Json }
      cf_period_by_grade: {
        Args: { p_from: string; p_to: string }
        Returns: {
          amount: number
          avg_price: number
          code: string
          farmers: number
          grade_id: string
          kg: number
          name: string
          purchases: number
        }[]
      }
      cf_period_by_point: {
        Args: { p_from: string; p_to: string }
        Returns: {
          amount: number
          avg_price: number
          farmers: number
          kg: number
          name: string
          point_id: string
          purchases: number
        }[]
      }
      cf_period_money: {
        Args: { p_from: string; p_to: string }
        Returns: {
          advanced: number
          paid: number
        }[]
      }
      cf_prepare_cards: {
        Args: { p_kebele?: string }
        Returns: {
          card_code: string
          card_issued_at: string
          farmer_id: string
          farmer_no: number
          kebele: string
          name: string
        }[]
      }
      cf_record_advance: {
        Args: {
          p_amount: number
          p_client_ref?: string
          p_day?: string
          p_farmer: string
          p_kind: string
          p_method?: Database["public"]["Enums"]["pay_method"]
          p_note?: string
        }
        Returns: string
      }
      cf_record_cash: {
        Args: {
          p_amount: number
          p_client_ref: string
          p_kind: string
          p_note: string
          p_user: string
        }
        Returns: string
      }
      cf_record_lot_sale: {
        Args: { p_amount: number; p_kg: number; p_lot: string }
        Returns: undefined
      }
      cf_record_purchase: {
        Args: {
          p_client_ref?: string
          p_day?: string
          p_farmer: string
          p_grade: string
          p_kg: number
          p_moisture?: string
          p_price: number
        }
        Returns: string
      }
      cf_record_purchase_at: {
        Args: {
          p_client_ref?: string
          p_day?: string
          p_farmer: string
          p_grade: string
          p_kg: number
          p_moisture?: string
          p_point?: string
          p_price: number
        }
        Returns: string
      }
      cf_remove_plot: { Args: { p_plot: string }; Returns: undefined }
      cf_season_letters: {
        Args: { p_farmer?: string; p_season: string }
        Returns: {
          available: number
          bonus: number
          bought: number
          ceiling: number
          farmer_id: string
          farmer_no: number
          kebele: string
          kg: number
          name: string
          owes: number
        }[]
      }
      cf_update_farmer: {
        Args: {
          p_active?: boolean
          p_farmer: string
          p_kebele: string
          p_name: string
          p_phone?: string
        }
        Returns: undefined
      }
      cf_void_advance: {
        Args: { p_advance: string; p_reason: string }
        Returns: undefined
      }
      cf_void_bonus: {
        Args: { p_bonus: string; p_reason: string }
        Returns: undefined
      }
      cf_void_cash: {
        Args: { p_move: string; p_reason: string }
        Returns: undefined
      }
      cf_void_purchase: {
        Args: { p_purchase: string; p_reason: string }
        Returns: undefined
      }
      create_tenant: {
        Args: {
          p_full_name: string
          p_lang?: string
          p_name: string
          p_phone: string
          p_vertical: Database["public"]["Enums"]["vertical"]
        }
        Returns: string
      }
      holiday_window: {
        Args: {
          p_code: string
          p_days_after?: number
          p_days_before?: number
          p_year: number
        }
        Returns: {
          from_day: string
          holiday_day: string
          last_year_day: string
          to_day: string
        }[]
      }
      import_draft_begin_read: {
        Args: { p_id: string }
        Returns: {
          kind: string
          photo_path: string
        }[]
      }
      import_draft_confirm: {
        Args: { p_client_ref: string; p_id: string; p_rows: Json }
        Returns: Json
      }
      import_draft_create: {
        Args: { p_kind: string; p_photo_path: string }
        Returns: string
      }
      import_draft_discard: { Args: { p_id: string }; Returns: boolean }
      import_draft_save_reading: {
        Args: { p_id: string; p_rows: Json }
        Returns: boolean
      }
      payment_event_ingest: {
        Args: {
          p_amount_santim: number
          p_channel: Database["public"]["Enums"]["pay_method"]
          p_client_ref: string
          p_confidence?: number
          p_counterparty_name?: string
          p_counterparty_phone?: string
          p_direction: string
          p_occurred_at: string
          p_provider_txn_id?: string
          p_rule_id?: string
          p_source?: string
        }
        Returns: {
          id: string
          outcome: string
        }[]
      }
      receive_stock: {
        Args: {
          p_batch?: string
          p_cost: number
          p_expiry?: string
          p_item: string
          p_qty: number
        }
        Returns: string
      }
      record_repayment: {
        Args: {
          p_amount: number
          p_client_ref?: string
          p_customer: string
          p_method?: Database["public"]["Enums"]["pay_method"]
          p_reference?: string
        }
        Returns: string
      }
      record_sale: {
        Args: {
          p_client_ref?: string
          p_customer?: string
          p_due?: string
          p_lines: Json
          p_method?: Database["public"]["Enums"]["pay_method"]
          p_paid?: number
        }
        Returns: string
      }
      signing_key_lookup: {
        Args: { p_key_ids: string[] }
        Returns: {
          key_id: string
          public_key: string
          revoked_at: string
          status: string
        }[]
      }
      signing_keys_due: {
        Args: { p_limit?: number }
        Returns: {
          reason: string
          tenant_id: string
        }[]
      }
      signing_private_key: {
        Args: { p_tenant: string }
        Returns: {
          key_id: string
          private_pkcs8: string
        }[]
      }
      signing_receipt_facts: {
        Args: { p_kind: string; p_ref: string; p_user: string }
        Returns: {
          business: string
          issued_at: number
          key_id: string
          receipt_no: string
          tenant_id: string
          total_cents: number
        }[]
      }
      signing_request_rotation: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      signing_revoke_key: {
        Args: { p_key_id: string; p_reason?: string }
        Returns: boolean
      }
      signing_store_key: {
        Args: {
          p_key_id: string
          p_private_pkcs8: string
          p_public_key: string
          p_tenant: string
        }
        Returns: string
      }
      staff_create_invite: {
        Args: {
          p_name?: string
          p_phone?: string
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: {
          code: string
          expires_at: string
          id: string
        }[]
      }
      staff_redeem_invite: {
        Args: { p_code: string; p_full_name?: string }
        Returns: {
          status: string
          tenant_id: string
        }[]
      }
      staff_revoke_invite: { Args: { p_id: string }; Returns: boolean }
      staff_set_active: {
        Args: { p_active: boolean; p_user: string }
        Returns: boolean
      }
      staff_set_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user: string
        }
        Returns: boolean
      }
      tenant_notify_settings_get: {
        Args: Record<PropertyKey, never>
        Returns: {
          observance: string
          quiet_from: string
          quiet_to: string
          saved: boolean
        }[]
      }
      tenant_notify_settings_set: {
        Args: { p_observance: string; p_quiet_from: string; p_quiet_to: string }
        Returns: undefined
      }
      upcoming_holidays: {
        Args: { p_lead_days?: number; p_today: string }
        Returns: {
          code: string
          day: string
          expected: boolean
          kind: string
          public_holiday: boolean
        }[]
      }
    }
    Enums: {
      pay_method: "cash" | "telebirr" | "cbe_birr" | "chapa" | "bank" | "other"
      user_role: "owner" | "manager" | "staff"
      vertical:
        | "clinic"
        | "pharmacy"
        | "school"
        | "hotel"
        | "garage"
        | "wholesale"
        | "transport"
        | "coffee"
        | "driving"
        | "rentals"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      pay_method: ["cash", "telebirr", "cbe_birr", "chapa", "bank", "other"],
      user_role: ["owner", "manager", "staff"],
      vertical: [
        "clinic",
        "pharmacy",
        "school",
        "hotel",
        "garage",
        "wholesale",
        "transport",
        "coffee",
        "driving",
        "rentals",
      ],
    },
  },
} as const
