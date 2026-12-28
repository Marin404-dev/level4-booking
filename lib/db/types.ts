
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "bookings": {
                  Row: {
                    "amount_due": number,"booking_code": string,"court_id": number,"created_at": string,"created_by": string | null,"customer_name": string | null,"end_hour": number,"gcash_reference": string | null,"hold_expires_at": string | null,"id": number,"is_special_price": boolean,"kind": string,"mobile": string | null,"notes": string | null,"play_date": string,"receipt_path": string | null,"receipt_tries": number,"reference_checked_at": string | null,"reference_sent_at": string | null,"request_hash": string | null,"request_id": string | null,"source": string,"start_hour": number,"status": string,"updated_at": string,"is_overdue": boolean | null
                  }
                  ComputedFields: "is_overdue"
                  Insert: {
                    "amount_due": number,"booking_code"?: string,"court_id": number,"created_at"?: string,"created_by"?: string | null,"customer_name"?: string | null,"end_hour": number,"gcash_reference"?: string | null,"hold_expires_at"?: string | null,"id"?: never,"is_special_price"?: boolean,"kind"?: string,"mobile"?: string | null,"notes"?: string | null,"play_date": string,"receipt_path"?: string | null,"receipt_tries"?: number,"reference_checked_at"?: string | null,"reference_sent_at"?: string | null,"request_hash"?: string | null,"request_id"?: string | null,"source"?: string,"start_hour": number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount_due"?: number,"booking_code"?: string,"court_id"?: number,"created_at"?: string,"created_by"?: string | null,"customer_name"?: string | null,"end_hour"?: number,"gcash_reference"?: string | null,"hold_expires_at"?: string | null,"id"?: never,"is_special_price"?: boolean,"kind"?: string,"mobile"?: string | null,"notes"?: string | null,"play_date"?: string,"receipt_path"?: string | null,"receipt_tries"?: number,"reference_checked_at"?: string | null,"reference_sent_at"?: string | null,"request_hash"?: string | null,"request_id"?: string | null,"source"?: string,"start_hour"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    }
                  ]
                },"courts": {
                  Row: {
                    "id": number,"is_active": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"is_active"?: boolean,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "id"?: never,"is_active"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"booking_id": number,"created_at": string,"created_by": string | null,"id": number,"method": string,"received_on": string,"reference_no": string | null,"request_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"booking_id": number,"created_at"?: string,"created_by"?: string | null,"id"?: never,"method": string,"received_on": string,"reference_no"?: string | null,"request_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"booking_id"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: never,"method"?: string,"received_on"?: string,"reference_no"?: string | null,"request_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "booking_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "address": string,"close_hour": number,"contact_number": string,"day_rate": number,"days_ahead": number,"gcash_name": string,"gcash_number": string,"gcash_qr": string,"gcash_qr_on": boolean,"hold_minutes": number,"id": number,"map_url": string,"max_hours_per_day": number,"night_rate": number,"night_start_hour": number,"online_booking_on": boolean,"open_hour": number,"payment_methods": (string)[],"venue_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"close_hour"?: number,"contact_number"?: string,"day_rate"?: number,"days_ahead"?: number,"gcash_name"?: string,"gcash_number"?: string,"gcash_qr"?: string,"gcash_qr_on"?: boolean,"hold_minutes"?: number,"id"?: number,"map_url"?: string,"max_hours_per_day"?: number,"night_rate"?: number,"night_start_hour"?: number,"online_booking_on"?: boolean,"open_hour"?: number,"payment_methods"?: (string)[],"venue_name"?: string
                  }
                  Update: {
                    "address"?: string,"close_hour"?: number,"contact_number"?: string,"day_rate"?: number,"days_ahead"?: number,"gcash_name"?: string,"gcash_number"?: string,"gcash_qr"?: string,"gcash_qr_on"?: boolean,"hold_minutes"?: number,"id"?: number,"map_url"?: string,"max_hours_per_day"?: number,"night_rate"?: number,"night_start_hour"?: number,"online_booking_on"?: boolean,"open_hour"?: number,"payment_methods"?: (string)[],"venue_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff": {
                  Row: {
                    "name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "name": string,"user_id": string
                  }
                  Update: {
                    "name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "booking_list": {
                  Row: {
                    "amount_due": number,"balance": number | null,"booking_code": string,"court_id": number,"court_name": string,"created_at": string,"customer_name": string | null,"end_hour": number,"gcash_reference": string | null,"hold_expires_at": string | null,"id": number,"is_special_price": boolean,"kind": string,"mobile": string | null,"notes": string | null,"paid": number,"play_date": string,"receipt_path": string | null,"reference_checked_at": string | null,"reference_sent_at": string | null,"source": string,"start_hour": number,"status": string | null,"to_check": boolean | null,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "bookings_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_payment":
{ Args: { "p_amount": number,"p_booking_id": number,"p_method": string,"p_received_on": string,"p_reference": string,"p_request_id": string }; Returns: undefined
                           },
"book_online":
{ Args: { "p_court": number,"p_date": string,"p_end": number,"p_mobile": string,"p_name": string,"p_request_id": string,"p_start": number }; Returns: {
              "amount": number,"code": string,"held_until": string
            }[]
                           },
"booking_price":
{ Args: { "p_end": number,"p_start": number }; Returns: number
                           },
"cancel_booking":
{ Args: { "p_id": number,"p_updated_at": string }; Returns: undefined
                           },
"cancel_online_booking":
{ Args: { "p_code": string }; Returns: boolean
                           },
"check_slot":
{ Args: { "p_court": number,"p_date": string,"p_end": number,"p_start": number }; Returns: undefined
                           },
"clean_name":
{ Args: { "p": string }; Returns: string
                           },
"clean_note":
{ Args: { "p": string }; Returns: string
                           },
"close_hours":
{ Args: { "p_courts": (number)[],"p_date": string,"p_end": number,"p_reason": string,"p_start": number }; Returns: undefined
                           },
"confirm_paid_booking":
{ Args: { "p_booking_id": number }; Returns: undefined
                           },
"confirm_payment":
{ Args: { "p_amount": number,"p_booking_id": number,"p_method": string,"p_received_on": string,"p_reference": string,"p_request_id": string }; Returns: undefined
                           },
"count_receipt_try":
{ Args: { "p_code": string }; Returns: undefined
                           },
"customer_booking":
{ Args: { "p_code": string }; Returns: Json
                           },
"forget_receipts":
{ Args: { "p_paths": (string)[] }; Returns: undefined
                           },
"import_bookings":
{ Args: { "p_rows": Json }; Returns: number
                           },
"insert_payment":
{ Args: { "p_amount": number,"p_booking_id": number,"p_by": string,"p_method": string,"p_received_on": string,"p_reference": string,"p_request_id": string }; Returns: undefined
                           },
"is_active_status":
{ Args: { "p": string }; Returns: boolean
                           },
"is_overdue":
{ Args: { "b": Omit<Database["public"]['Tables']["bookings"]['Row'], Database["public"]['Tables']["bookings"]['ComputedFields']> }; Returns: boolean
                           },
"is_saved_payment":
{ Args: { "p_amount": number,"p_booking_id": number,"p_method": string,"p_received_on": string,"p_reference": string,"p_request_id": string }; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"list_bookings":
{ Args: { "p_from": string,"p_limit"?: number,"p_query": string,"p_status": string,"p_to": string,"p_unpaid_only": boolean }; Returns: Json
                           },
"lock_days":
{ Args: { "p_days": (string)[] }; Returns: undefined
                           },
"month_summary":
{ Args: { "p_month": string }; Returns: Json
                           },
"normalize_mobile":
{ Args: { "p": string }; Returns: string
                           },
"public_info":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"receipts_to_delete":
{ Args: Record<PropertyKey, never>; Returns: {
              "path": string
            }[]
                           },
"reference_digits":
{ Args: { "p_reference": string }; Returns: string
                           },
"reference_uses":
{ Args: { "p_booking_id": number,"p_reference": string,"p_request_id": string }; Returns: {
              "booking_id": number,"court_name": string,"customer_name": string,"end_hour": number,"play_date": string,"start_hour": number
            }[]
                           },
"release_expired_holds":
{ Args: { "p_date": string }; Returns: undefined
                           },
"reopen_hours":
{ Args: { "p_id": number }; Returns: undefined
                           },
"require_staff":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"save_booking":
{ Args: { "p_court": number,"p_date": string,"p_end": number,"p_id": number,"p_mobile": string,"p_name": string,"p_notes": string,"p_payments": Json,"p_request_id": string,"p_special_price": number,"p_start": number,"p_status": string,"p_updated_at": string }; Returns: number
                           },
"save_settings":
{ Args: { "p_courts": Json,"p_settings": Json }; Returns: undefined
                           },
"settle_late_payment":
{ Args: { "p_amount": number,"p_booking_id": number,"p_method": string,"p_outcome": string,"p_received_on": string,"p_request_id": string }; Returns: undefined
                           },
"slot_start":
{ Args: { "p_date": string,"p_hour": number }; Returns: string
                           },
"submit_reference":
{ Args: { "p_code": string,"p_receipt": string,"p_reference": string }; Returns: string
                           },
"taken_hours":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "court_id": number,"hour": number,"play_date": string
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
