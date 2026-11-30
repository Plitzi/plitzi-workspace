import BlockHtml from './advanced/BlockHtml/Settings';
import BlockJsx from './advanced/BlockJsx/Settings';
import Custom from './advanced/Custom/Settings';
import NodeHtml from './advanced/NodeHtml/Settings';
import PlitziSdk from './advanced/PlitziSdk/Settings';
import Reference from './advanced/Reference/Settings';
import Button from './basic/Button/Settings';
import Countdown from './basic/Countdown/Settings';
import DropdownPopup from './basic/Dropdown/DropdownPopup/Settings';
import Dropdown from './basic/Dropdown/Settings';
import Heading from './basic/Heading/Settings';
import Link from './basic/Link/Settings';
import Markdown from './basic/Markdown/Settings';
import Paragraph from './basic/Paragraph/Settings';
import RichText from './basic/RichText/Settings';
import Text from './basic/Text/Settings';
import ThemeToggle from './basic/ThemeToggle/Settings';
import Form from './form/Form/Settings';
import FormControl from './form/FormControl/Settings';
import LayoutContainer from './internal/LayoutContainer/Settings';
import Loading from './internal/Loading/Settings';
import NotFound from './internal/NotFound/Settings';
import Page from './internal/Page/Settings';
import Chart from './media/Chart/Settings';
import Embed from './media/Embed/Settings';
import FontAwesome from './media/FontAwesome/Settings';
import Image from './media/Image/Settings';
import Svg from './media/Svg/Settings';
import Video from './media/Video/Settings';
import ApiContainer from './provider/ApiContainer/Settings';
import Channel from './provider/Channel/Settings';
import CarouselTrack from './structure/Carousel/CarouselTrack/Settings';
import Carousel from './structure/Carousel/Settings';
import Container from './structure/Container/Settings';
import DialogContainer from './structure/DialogContainer/Settings';
import DisclosureSummary from './structure/Disclosure/DisclosureSummary/Settings';
import Disclosure from './structure/Disclosure/Settings';
import FocusGroup from './structure/FocusGroup/Settings';
import ListItem from './structure/List/ListItem/Settings';
import List from './structure/List/Settings';
import ModalContainer from './structure/ModalContainer/Settings';
import Pagination from './structure/Pagination/Settings';
import TabContainer from './structure/TabContainer/Settings';
import TabContainerBody from './structure/TabContainer/TabContainerBody/Settings';
import TabContainerHeader from './structure/TabContainer/TabContainerHeader/Settings';
import TabContainerItem from './structure/TabContainer/TabContainerItem/Settings';
import Table from './structure/Table/Settings';
import TableColumn from './structure/Table/TableColumn/Settings';
import TimeWindow from './structure/TimeWindow/Settings';
import Variants from './structure/Variants/Settings';
import VariantItem from './structure/Variants/VariantItem/Settings';
import Account from './user/Account/Settings';
import Avatar from './user/Avatar/Settings';
import CookieConsentButton from './user/CookieConsent/CookieConsentButton/Settings';
import CookieConsentCategory from './user/CookieConsent/CookieConsentCategory/Settings';
import CookieConsentSettings from './user/CookieConsent/CookieConsentSettings/Settings';
import CookieConsent from './user/CookieConsent/Settings';
import SignInForm from './user/SignInForm/Settings';

import type { elementDeclarations } from './declarations';
import type { FC } from 'react';

type ElementType = (typeof elementDeclarations)[keyof typeof elementDeclarations]['type'];

// Keyed by the element's type, which is what the builder looks one up by — and every element has one, even with nothing
// of its own to set: a key that is not a type is a panel never shown, and a type with none reads as a broken element.
// Each panel takes its element's own attributes as props, so no one props type holds them all.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const defaultElementsSettings: Record<string, FC<any>> = {
  dropdown: Dropdown,
  dropdownPopup: DropdownPopup,
  plitziSdk: PlitziSdk,
  custom: Custom,
  reference: Reference,
  blockHtml: BlockHtml,
  blockJsx: BlockJsx,
  page: Page,
  loading: Loading,
  notFound: NotFound,
  container: Container,
  focusGroup: FocusGroup,
  layoutContainer: LayoutContainer,
  dialogContainer: DialogContainer,
  disclosure: Disclosure,
  disclosureSummary: DisclosureSummary,
  modalContainer: ModalContainer,
  carousel: Carousel,
  carouselTrack: CarouselTrack,
  tabContainer: TabContainer,
  tabContainerBody: TabContainerBody,
  tabContainerHeader: TabContainerHeader,
  tabContainerItem: TabContainerItem,
  timeWindow: TimeWindow,
  variants: Variants,
  variantItem: VariantItem,
  account: Account,
  avatar: Avatar,
  cookieConsent: CookieConsent,
  cookieConsentButton: CookieConsentButton,
  cookieConsentSettings: CookieConsentSettings,
  cookieConsentCategory: CookieConsentCategory,
  signInForm: SignInForm,
  heading: Heading,
  image: Image,
  video: Video,
  embed: Embed,
  chart: Chart,
  svg: Svg,
  fontAwesome: FontAwesome,
  button: Button,
  countdown: Countdown,
  paragraph: Paragraph,
  text: Text,
  themeToggle: ThemeToggle,
  markdown: Markdown,
  richText: RichText,
  pagination: Pagination,
  nodeHtml: NodeHtml,
  list: List,
  listItem: ListItem,
  table: Table,
  tableColumn: TableColumn,
  link: Link,
  form: Form,
  formControl: FormControl,
  apiContainer: ApiContainer,
  channel: Channel
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each element's own props, as the registry above says
} satisfies Record<ElementType, FC<any>>;

export { defaultElementsSettings };
